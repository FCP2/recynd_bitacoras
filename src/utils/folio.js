function buildFolio(id, date = new Date()) {
  const year = date.getFullYear();
  return `REC-${year}-${String(id).padStart(6, '0')}`;
}

module.exports = { buildFolio };
