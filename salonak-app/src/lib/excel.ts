import * as XLSX from 'xlsx';

export const exportToExcel = (data: any[], fileName: string, sheetName: string = 'Sheet1') => {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(data);
  
  // Auto-width columns
  const wscols = Object.keys(data[0] || {}).map(k => ({ wch: Math.max(k.length, 10) }));
  ws['!cols'] = wscols;

  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, `${fileName}.xlsx`);
};

export const exportMultipleSheets = (sheets: { data: any[], sheetName: string }[], fileName: string) => {
  const wb = XLSX.utils.book_new();
  
  sheets.forEach(({ data, sheetName }) => {
    const ws = XLSX.utils.json_to_sheet(data);
    const wscols = Object.keys(data[0] || {}).map(k => ({ wch: Math.max(k.length, 10) }));
    ws['!cols'] = wscols;
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  });
  
  XLSX.writeFile(wb, `${fileName}.xlsx`);
};
