from io import BytesIO
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Image, Table, TableStyle
from reportlab.lib.units import inch
from reportlab.lib.enums import TA_CENTER
from django.http import HttpResponse
import os

class PDFService:
    @staticmethod
    def generate_ticket_pdf(booking_data, ticket_data, user_name):
        """Generate a PDF ticket for download"""
        try:
            print(f"📄 Generating PDF for ticket {ticket_data.get('id')}")
            
            # Create buffer for PDF
            buffer = BytesIO()
            
            # Create PDF document
            doc = SimpleDocTemplate(
                buffer,
                pagesize=letter,
                rightMargin=72,
                leftMargin=72,
                topMargin=72,
                bottomMargin=18
            )
            
            # Content
            elements = []
            
            # Styles
            styles = getSampleStyleSheet()
            
            # Custom styles
            title_style = ParagraphStyle(
                'CustomTitle',
                parent=styles['Heading1'],
                fontSize=24,
                textColor=colors.HexColor('#FFD700'),  # Golden color
                alignment=TA_CENTER,
                spaceAfter=30
            )
            
            header_style = ParagraphStyle(
                'CustomHeader',
                parent=styles['Heading2'],
                fontSize=14,
                textColor=colors.HexColor('#333333'),
                spaceAfter=12
            )
            
            normal_style = ParagraphStyle(
                'CustomNormal',
                parent=styles['Normal'],
                fontSize=11,
                textColor=colors.HexColor('#666666'),
                spaceAfter=6
            )
            
            # Title with blurred effect suggestion
            title = Paragraph("Golden Bus Ticket", title_style)
            elements.append(title)
            
            # Note: For actual blurred logo, you would need an image file
            # elements.append(Image('path/to/blurred_logo.png', width=2*inch, height=1*inch))
            
            # Divider
            elements.append(Spacer(1, 20))
            
            # Ticket Information
            ticket_info = [
                ['Booking ID:', booking_data.get('booking_code', 'N/A')],
                ['Ticket ID:', f"TKT{ticket_data.get('id', '00000'):06d}"],
                ['Passenger:', user_name],
                ['Route:', f"{booking_data.get('route', {}).get('from', 'N/A')} → {booking_data.get('route', {}).get('to', 'N/A')}"],
                ['Departure:', f"{booking_data.get('date', 'N/A')} at {booking_data.get('time', 'N/A')}"],
                ['Bus:', f"{booking_data.get('bus_name', 'N/A')} ({booking_data.get('bus_number', 'N/A')})"],
                ['Seat:', ticket_data.get('seat_display', 'N/A')],
                ['Seat Number:', str(ticket_data.get('seat_number', 'N/A'))],
                ['Status:', 'CONFIRMED'],
                ['Issued On:', booking_data.get('booking_date', 'N/A').split('T')[0] if booking_data.get('booking_date') else 'N/A']
            ]
            
            # Create table
            table = Table(ticket_info, colWidths=[2*inch, 3*inch])
            table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#FFD700')),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.black),
                ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, 0), 12),
                ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
                ('BACKGROUND', (0, 1), (-1, -1), colors.HexColor('#F8F9FA')),
                ('GRID', (0, 0), (-1, -1), 1, colors.HexColor('#DDDDDD')),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ]))
            
            elements.append(table)
            elements.append(Spacer(1, 30))
            
            # Important Notes
            notes_style = ParagraphStyle(
                'NotesStyle',
                parent=styles['Normal'],
                fontSize=10,
                textColor=colors.red,
                backColor=colors.HexColor('#FFF3CD'),
                borderPadding=10,
                borderColor=colors.HexColor('#FFEEBA'),
                borderWidth=1
            )
            
            notes = Paragraph(
                "<b>IMPORTANT:</b><br/>"
                "• Please arrive at the bus station 30 minutes before departure<br/>"
                "• Bring this ticket and a valid ID for check-in<br/>"
                "• Seat changes are not permitted<br/>"
                "• Ticket is non-transferable<br/>"
                "• For assistance, contact: busgolden00@gmail.com",
                notes_style
            )
            elements.append(notes)
            
            # Build PDF
            doc.build(elements)
            
            # Get PDF value
            pdf = buffer.getvalue()
            buffer.close()
            
            print(f"✅ PDF generated successfully ({len(pdf)} bytes)")
            return pdf
            
        except Exception as e:
            print(f"❌ Error generating PDF: {e}")
            import traceback
            traceback.print_exc()
            return None

    @staticmethod
    def generate_booking_pdf(booking_data, user_name):
        """Generate a PDF with all tickets for a booking"""
        try:
            print(f"📄 Generating booking PDF for {booking_data.get('booking_code')}")
            
            buffer = BytesIO()
            doc = SimpleDocTemplate(
                buffer,
                pagesize=letter,
                rightMargin=72,
                leftMargin=72,
                topMargin=72,
                bottomMargin=18
            )
            
            elements = []
            styles = getSampleStyleSheet()
            
            # Title
            title_style = ParagraphStyle(
                'TitleStyle',
                parent=styles['Heading1'],
                fontSize=22,
                textColor=colors.HexColor('#FFD700'),
                alignment=TA_CENTER,
                spaceAfter=30
            )
            
            title = Paragraph(f"Golden Bus - Booking {booking_data.get('booking_code')}", title_style)
            elements.append(title)
            
            # Booking Summary
            summary_data = [
                ['Booking ID:', booking_data.get('booking_code')],
                ['Passenger:', user_name],
                ['Route:', f"{booking_data.get('route', {}).get('from')} → {booking_data.get('route', {}).get('to')}"],
                ['Departure:', f"{booking_data.get('date')} at {booking_data.get('time')}"],
                ['Bus:', f"{booking_data.get('bus_name')} ({booking_data.get('bus_number')})"],
                ['Total Passengers:', str(booking_data.get('passengers', 0))],
                ['Total Amount:', f"{booking_data.get('total_amount', 0)} ETB"],
                ['Status:', booking_data.get('status', '').upper()],
                ['Booked On:', booking_data.get('booking_date', '').split('T')[0] if booking_data.get('booking_date') else '']
            ]
            
            table = Table(summary_data, colWidths=[2*inch, 4*inch])
            table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#FFD700')),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.black),
                ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
                ('GRID', (0, 0), (-1, -1), 1, colors.HexColor('#DDDDDD')),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ]))
            
            elements.append(table)
            elements.append(Spacer(1, 30))
            
            # Individual Tickets
            header_style = ParagraphStyle(
                'HeaderStyle',
                parent=styles['Heading2'],
                fontSize=16,
                textColor=colors.HexColor('#333333'),
                spaceAfter=20
            )
            
            header = Paragraph("Tickets", header_style)
            elements.append(header)
            
            for i, ticket in enumerate(booking_data.get('tickets', []), 1):
                ticket_info = [
                    ['Ticket #:', f"TKT{ticket.get('id', '00000'):06d}"],
                    ['Seat:', ticket.get('seat_display')],
                    ['Seat Number:', str(ticket.get('seat_number'))],
                    [' ', ' '],  # Empty row for spacing
                ]
                
                ticket_table = Table(ticket_info, colWidths=[1.5*inch, 4.5*inch])
                ticket_table.setStyle(TableStyle([
                    ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#E9ECEF')),
                    ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
                    ('GRID', (0, 0), (-1, -2), 1, colors.HexColor('#DDDDDD')),
                ]))
                
                elements.append(ticket_table)
                elements.append(Spacer(1, 15))
            
            # Footer
            footer_style = ParagraphStyle(
                'FooterStyle',
                parent=styles['Normal'],
                fontSize=9,
                textColor=colors.gray,
                alignment=TA_CENTER,
                spaceBefore=40
            )
            
            footer = Paragraph(
                "Thank you for choosing Golden Bus!<br/>"
                "For support: busgolden00@gmail.com | © 2025 Golden Bus",
                footer_style
            )
            elements.append(footer)
            
            doc.build(elements)
            pdf = buffer.getvalue()
            buffer.close()
            
            print(f"✅ Booking PDF generated successfully ({len(pdf)} bytes)")
            return pdf
            
        except Exception as e:
            print(f"❌ Error generating booking PDF: {e}")
            import traceback
            traceback.print_exc()
            return None