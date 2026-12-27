import ExcelJS from 'exceljs';
import Service from '../models/Service.js';
import Booking from '../models/Booking.js';

const addBookingsSheet = (workbook, sheetName, bookings) => {
  if (bookings.length === 0) return;

  const bookingSheet = workbook.addWorksheet(sheetName.substring(0, 30));
  bookingSheet.columns = [
    { header: 'Booking ID', key: 'id', width: 25 },
    { header: 'Customer Name', key: 'customerName', width: 20 },
    { header: 'Phone', key: 'phone', width: 15 },
    { header: 'Email', key: 'email', width: 25 },
    { header: 'Booking Date', key: 'bookingDate', width: 15 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Notes', key: 'notes', width: 30 },
    { header: 'Created At', key: 'createdAt', width: 20 }
  ];

  bookingSheet.getRow(1).font = { bold: true, size: 11 };
  bookingSheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF95B3D7' }
  };

  bookings.forEach(booking => {
    const row = bookingSheet.addRow({
      id: booking._id.toString(),
      customerName: booking.customerName || 'N/A',
      phone: booking.phone,
      email: booking.customerEmail || 'N/A',
      bookingDate: new Date(booking.bookingDate).toLocaleDateString('en-US'),
      status: booking.status,
      notes: booking.notes || '',
      createdAt: new Date(booking.createdAt).toLocaleString('en-US')
    });

    const statusCell = row.getCell('status');
    const statusColors = {
      confirmed: 'FFC6EFCE',
      pending: 'FFFFEB9C',
      cancelled: 'FFFFC7CE',
      completed: 'FFD9E1F2'
    };
    const statusColor = statusColors[booking.status];
    if (statusColor) {
      statusCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: statusColor }
      };
    }
  });

  bookingSheet.autoFilter = { from: 'A1', to: 'H1' };
};

const getStatusCounts = (bookings) => ({
  pending: bookings.filter(b => b.status === 'pending').length,
  confirmed: bookings.filter(b => b.status === 'confirmed').length,
  completed: bookings.filter(b => b.status === 'completed').length,
  cancelled: bookings.filter(b => b.status === 'cancelled').length
});

/**
 * Export bookings to Excel with multiple sheets (one per service)
 * @returns {Promise<Buffer>} Excel file buffer
 */
export const exportBookingsToExcel = async () => {
  const workbook = new ExcelJS.Workbook();
  
  // Set workbook properties
  workbook.creator = 'Salonak';
  workbook.created = new Date();
  workbook.modified = new Date();
  
  // Get all services with their bookings
  const services = await Service.find({ isActive: true }).lean();
  
  // Create a summary sheet
  const summarySheet = workbook.addWorksheet('Summary', {
    properties: { tabColor: { argb: 'FF4F81BD' } }
  });
  
  // Summary sheet headers
  summarySheet.columns = [
    { header: 'Service Name', key: 'serviceName', width: 30 },
    { header: 'Total Bookings', key: 'totalBookings', width: 15 },
    { header: 'Pending', key: 'pending', width: 12 },
    { header: 'Confirmed', key: 'confirmed', width: 12 },
    { header: 'Completed', key: 'completed', width: 12 },
    { header: 'Cancelled', key: 'cancelled', width: 12 }
  ];
  
  // Style summary header
  summarySheet.getRow(1).font = { bold: true, size: 12 };
  summarySheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF4F81BD' }
  };
  summarySheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  
  // Process each service
  for (const service of services) {
    const bookings = await Booking.find({ serviceId: service._id })
      .sort({ bookingDate: -1 })
      .lean();
    
    // Add to summary
    const statusCounts = getStatusCounts(bookings);
    
    summarySheet.addRow({
      serviceName: service.title,
      totalBookings: bookings.length,
      ...statusCounts
    });
    
    addBookingsSheet(workbook, service.title, bookings);
  }

  // Manual desktop bookings no longer need a service, so export them separately.
  const generalBookings = await Booking.find({ serviceId: null })
    .sort({ bookingDate: -1 })
    .lean();

  if (generalBookings.length > 0) {
    summarySheet.addRow({
      serviceName: 'General Booking',
      totalBookings: generalBookings.length,
      ...getStatusCounts(generalBookings)
    });
    addBookingsSheet(workbook, 'General Bookings', generalBookings);
  }
  
  // If no services, add a message
  if (services.length === 0 && generalBookings.length === 0) {
    summarySheet.addRow({
      serviceName: 'No services found',
      totalBookings: 0,
      pending: 0,
      confirmed: 0,
      completed: 0,
      cancelled: 0
    });
  }
  
  // Generate buffer
  const buffer = await workbook.xlsx.writeBuffer();
  return buffer;
};

/**
 * Export analytics to Excel
 * @param {Date} startDate - Start date for analytics
 * @param {Date} endDate - End date for analytics
 * @returns {Promise<Buffer>} Excel file buffer
 */
export const exportAnalyticsToExcel = async (startDate, endDate) => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Analytics');
  
  // Add headers
  sheet.columns = [
    { header: 'Date', key: 'date', width: 15 },
    { header: 'Service', key: 'service', width: 30 },
    { header: 'Page Views', key: 'pageViews', width: 12 },
    { header: 'Unique Visitors', key: 'uniqueVisitors', width: 15 },
    { header: 'Bookings', key: 'bookings', width: 12 },
    { header: 'Mobile', key: 'mobile', width: 10 },
    { header: 'Tablet', key: 'tablet', width: 10 },
    { header: 'Desktop', key: 'desktop', width: 10 }
  ];
  
  // Style header
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF4F81BD' }
  };
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  
  // Fetch and add data
  const { Analytics } = await import('../models/Analytics.js');
  const analyticsData = await Analytics.find({
    date: { $gte: startDate, $lte: endDate }
  })
    .populate('serviceId', 'title')
    .sort({ date: -1 })
    .lean();
  
  analyticsData.forEach(data => {
    sheet.addRow({
      date: new Date(data.date).toLocaleDateString('en-US'),
      service: data.serviceId?.title || 'All Services',
      pageViews: data.pageViews,
      uniqueVisitors: data.uniqueVisitors,
      bookings: data.bookings,
      mobile: data.platforms?.mobile || 0,
      tablet: data.platforms?.tablet || 0,
      desktop: data.platforms?.desktop || 0
    });
  });
  
  const buffer = await workbook.xlsx.writeBuffer();
  return buffer;
};

export default {
  exportBookingsToExcel,
  exportAnalyticsToExcel
};
