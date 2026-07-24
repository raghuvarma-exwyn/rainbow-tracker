const { appointments: Appointment, payments: Payment, sequelize } = require("../models");
const razorpay = require("../config/razorpay");
const crypto = require("crypto");

module.exports = {

    /* ==============================
       CREATE ORDER
    ============================== */
    async createOrder(appointmentId) {
        try {
            const appointment = await Appointment.findOne({
                where: { his_booking_id: appointmentId }
            });

            if (!appointment) throw new Error("Appointment not found");

            const order = await razorpay.orders.create({
                amount: Number(appointment.price) * 100,
                currency: "INR",
                receipt: `APP-${appointment.his_booking_id}`
            });

            await sequelize.transaction(async (t) => {
                await appointment.update({
                    transaction_id: order.id,
                    payment_type: "razorpay",
                    payment_status: "pending"
                }, { transaction: t });
            });
            order.key_id = process.env.RAZORPAY_KEY_ID;
            return order;

        } catch (error) {
            console.error("Error in createOrder:", error);
            throw error;
        }
    },

    /* ==============================
       FETCH ORDER PAYMENTS
    ============================== */
    async fetchOrderPayments(orderId) {
        try {
            return await razorpay.orders.fetchPayments(orderId);
        } catch (error) {
            console.error("Error in fetchOrderPayments:", error);
            throw error;
        }
    },

    /* ==============================
       VERIFY CHECKOUT PAYMENT
    ============================== */
    async verifyCheckoutPayment(data) {
        try {
            const {
                razorpay_order_id,
                razorpay_payment_id,
                razorpay_signature
            } = data;

            const body = razorpay_order_id + "|" + razorpay_payment_id;

            const expectedSignature = crypto
                .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
                .update(body)
                .digest("hex");

            if (expectedSignature !== razorpay_signature) {
                throw new Error("Invalid signature");
            }

            return await sequelize.transaction(async (t) => {

                const appointment = await Appointment.findOne({
                    where: { transaction_id: razorpay_order_id },
                    transaction: t
                });

                if (!appointment) throw new Error("Appointment not found");

                const exists = await Payment.findOne({
                    where: { bank_ref_num: razorpay_payment_id },
                    transaction: t
                });

                if (!exists) {
                    await Payment.create({
                        txnid: razorpay_order_id,
                        amount: appointment.price,
                        status: "success",
                        bank_ref_num: razorpay_payment_id,
                        source: "razorpay_checkout",
                        payu_response: data
                    }, { transaction: t });
                }

                await appointment.update({
                    payment_status: "success",
                    reference_number: razorpay_payment_id
                }, { transaction: t });

                return true;
            });

        } catch (error) {
            console.error("Error in verifyCheckoutPayment:", error);
            throw error;
        }
    },

    /* ==============================
       GENERATE PAYMENT LINK
    ============================== */
    async generatePaymentLink(appointmentId) {
        try {

            const appointment = await Appointment.findOne({
                where: { his_booking_id: appointmentId },
                include: [{ association: "patient" }]
            });

            if (!appointment) throw new Error("Appointment not found");

            const paymentLink = await razorpay.paymentLink.create({
                amount: Number(appointment.price) * 100,
                currency: "INR",
                description: `Appointment Payment - ${appointment.his_booking_id}`,
                customer: {
                    name: appointment.patient?.name || "Patient",
                    contact: appointment.patient?.mobile || "",
                    email: appointment.patient?.email || ""
                },
                notify: {
                    sms: true,
                    email: true
                },
                callback_url: process.env.PAYMENT_CALLBACK_URL,
                callback_method: "get"
            });

            await sequelize.transaction(async (t) => {
                await appointment.update({
                    transaction_id: paymentLink.order_id,
                    payment_type: "razorpay",
                    payment_status: "pending"
                }, { transaction: t });
            });

            return {
                link: paymentLink.short_url,
                orderId: paymentLink.order_id
            };

        } catch (error) {
            console.error("Error in generatePaymentLink:", error);
            throw error;
        }
    },

    /* ==============================
       HANDLE WEBHOOK
    ============================== */
    async handleWebhook(rawBody, signature) {
        try {
            const expected = crypto
                .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
                .update(rawBody)
                .digest("hex");

            if (expected !== signature) {
                throw new Error("Invalid webhook signature");
            }

            const event = JSON.parse(rawBody.toString());
            const eventType = event.event;

            const entity =
                event.payload?.payment?.entity ||
                event.payload?.order?.entity ||
                event.payload?.refund?.entity;

            if (!entity) return { status: "ignored" };

            const orderId = entity.order_id || entity.id;
            const paymentId = entity.id;

            return await sequelize.transaction(async (t) => {

                const exists = await Payment.findOne({
                    where: { bank_ref_num: paymentId },
                    transaction: t
                });

                if (!exists) {
                    await Payment.create({
                        txnid: orderId,
                        amount: entity.amount ? entity.amount / 100 : 0,
                        status: entity.status || eventType,
                        bank_ref_num: paymentId,
                        source: "razorpay_webhook",
                        payu_response: event
                    }, { transaction: t });
                }

                switch (eventType) {

                    case "payment.captured":
                    case "payment.authorized":
                    case "payment_link.paid":
                    case "order.paid":
                        await Appointment.update({
                            payment_status: "success",
                            reference_number: paymentId
                        }, {
                            where: { transaction_id: orderId },
                            transaction: t
                        });
                        break;

                    case "payment.failed":
                        await Appointment.update({
                            payment_status: "failure"
                        }, {
                            where: { transaction_id: orderId },
                            transaction: t
                        });
                        break;

                    case "refund.created":
                    case "refund.processed":
                        await Appointment.update({
                            payment_status: "refunded"
                        }, {
                            where: { reference_number: entity.payment_id },
                            transaction: t
                        });
                        break;

                    default:
                        console.log("Unhandled Razorpay event:", eventType);
                }

                return { status: "processed", event: eventType };
            });

        } catch (error) {
            console.error("Error in handleWebhook:", error);
            throw error;
        }
    }

};