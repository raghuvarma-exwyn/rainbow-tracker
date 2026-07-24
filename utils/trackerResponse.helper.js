const paginationMeta = (count, page, pageSize) => ({
  total: count,
  page: Number(page),
  pageSize: Number(pageSize),
  totalPages: Math.ceil(count / pageSize) || 0,
});

module.exports = { paginationMeta };
