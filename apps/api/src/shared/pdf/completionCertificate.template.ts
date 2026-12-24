// PDF template for official verifiable internship completion certificates.
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export interface CompletionCertificateData {
  universityName: string;
  documentCode: string;
  verificationCode: string;
  completionDate: Date;
  studentName: string;
  studentIdNumber: string;
  departmentName: string;
  degreeProgram: string;
  hostOrganizationName: string;
  programTitle: string;
  projectTitle: string;
  companyScore: string;
  academicScore: string;
  weightedTotal: string;
  letterGrade: string;
  issuedByName: string;
  verifyUrl: string;
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function generateCompletionCertificatePdf(
  data: CompletionCertificateData,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`Completion Certificate - ${data.documentCode}`);
  pdfDoc.setAuthor(data.universityName);
  pdfDoc.setSubject('Official Certificate of Internship Completion');

  // Landscape A4 for a classic official certificate layout
  const page = pdfDoc.addPage([841.89, 595.28]);
  const { width, height } = page.getSize();

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const navy = rgb(0.08, 0.16, 0.34);
  const gold = rgb(0.76, 0.57, 0.14);
  const slate = rgb(0.25, 0.3, 0.38);
  const lightBg = rgb(0.97, 0.98, 1);

  // Outer & Inner Certificate Borders
  page.drawRectangle({
    x: 24,
    y: 24,
    width: width - 48,
    height: height - 48,
    color: lightBg,
    borderColor: navy,
    borderWidth: 3,
  });

  page.drawRectangle({
    x: 34,
    y: 34,
    width: width - 68,
    height: height - 68,
    borderColor: gold,
    borderWidth: 1.5,
  });

  // Top Header Strip
  page.drawRectangle({
    x: 34,
    y: height - 122,
    width: width - 68,
    height: 88,
    color: navy,
  });

  const drawCentered = (
    text: string,
    y: number,
    size: number,
    font: typeof fontBold,
    color: ReturnType<typeof rgb>,
  ) => {
    const textWidth = font.widthOfTextAtSize(text, size);
    page.drawText(text, {
      x: (width - textWidth) / 2,
      y,
      size,
      font,
      color,
    });
  };

  drawCentered(data.universityName.toUpperCase(), height - 68, 18, fontBold, rgb(1, 1, 1));
  drawCentered(
    'CERTIFICATE OF INTERNSHIP COMPLETION',
    height - 100,
    22,
    fontBold,
    rgb(0.98, 0.82, 0.35),
  );

  // Main Citation
  drawCentered('This is to officially certify that', height - 170, 12, fontRegular, slate);
  drawCentered(data.studentName, height - 208, 28, fontBold, navy);

  page.drawLine({
    start: { x: 200, y: height - 218 },
    end: { x: width - 200, y: height - 218 },
    thickness: 1.2,
    color: gold,
  });

  drawCentered(
    `Student ID: ${data.studentIdNumber}  |  ${data.degreeProgram}  |  Department of ${data.departmentName}`,
    height - 242,
    11,
    fontRegular,
    slate,
  );

  drawCentered(
    `has successfully completed an official internship placement hosted by`,
    height - 274,
    12,
    fontRegular,
    slate,
  );
  drawCentered(data.hostOrganizationName, height - 300, 17, fontBold, navy);
  drawCentered(`Program: ${data.programTitle}`, height - 324, 11.5, fontRegular, slate);
  drawCentered(`Project: ${data.projectTitle}`, height - 344, 11.5, fontBold, slate);

  // Evaluation Summary Strip
  const boxW = 540;
  const boxX = (width - boxW) / 2;
  page.drawRectangle({
    x: boxX,
    y: height - 424,
    width: boxW,
    height: 58,
    color: rgb(1, 1, 1),
    borderColor: gold,
    borderWidth: 1,
  });

  drawCentered(
    `Company Score: ${data.companyScore}%   |   Academic Score: ${data.academicScore}%   |   Weighted Total: ${data.weightedTotal}%   |   Final Grade: ${data.letterGrade}`,
    height - 392,
    11.5,
    fontBold,
    navy,
  );
  drawCentered(
    `Status: PASSED   |   Completion Date: ${formatDate(data.completionDate)}`,
    height - 412,
    10.5,
    fontRegular,
    slate,
  );

  // Signature & Metadata Row
  page.drawLine({
    start: { x: 90, y: 120 },
    end: { x: 290, y: 120 },
    thickness: 1,
    color: navy,
  });
  page.drawText(data.issuedByName, {
    x: 90,
    y: 103,
    size: 11,
    font: fontBold,
    color: navy,
  });
  page.drawText(`Internship Officer, ${data.universityName}`, {
    x: 90,
    y: 88,
    size: 9.5,
    font: fontRegular,
    color: slate,
  });

  page.drawText(`Document Code: ${data.documentCode}`, {
    x: width - 290,
    y: 118,
    size: 9.5,
    font: fontBold,
    color: navy,
  });
  page.drawText(`Verification Code: ${data.verificationCode}`, {
    x: width - 290,
    y: 103,
    size: 9.5,
    font: fontRegular,
    color: slate,
  });
  page.drawText(`Issued: ${formatDate(data.completionDate)}`, {
    x: width - 290,
    y: 88,
    size: 9.5,
    font: fontRegular,
    color: slate,
  });

  // Footer verification line
  drawCentered(
    `Verify authenticity online: ${data.verifyUrl}`,
    54,
    8.5,
    fontRegular,
    slate,
  );

  return pdfDoc.save();
}
