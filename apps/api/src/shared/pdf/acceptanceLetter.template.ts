// PDF template for official verifiable internship placement and acceptance letters.
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export interface AcceptanceLetterData {
  universityName: string;
  documentCode: string;
  verificationCode: string;
  issuedAt: Date;
  studentName: string;
  studentEmail: string;
  studentIdNumber: string;
  departmentName: string;
  degreeProgram: string;
  hostOrganizationName: string;
  programTitle: string;
  programType: string;
  location: string;
  startDate: Date | null;
  endDate: Date | null;
  issuedByName: string;
  verifyUrl: string;
}

function formatDate(date: Date | null): string {
  if (!date) return 'To be confirmed';
  return date.toISOString().slice(0, 10);
}

export async function generateAcceptanceLetterPdf(
  data: AcceptanceLetterData,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`Acceptance Letter - ${data.documentCode}`);
  pdfDoc.setAuthor(data.universityName);
  pdfDoc.setSubject('Official Internship Placement & Acceptance Letter');

  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const navy = rgb(0.08, 0.16, 0.34);
  const slate = rgb(0.25, 0.3, 0.38);
  const lightBg = rgb(0.95, 0.96, 0.99);
  const border = rgb(0.78, 0.82, 0.89);

  // Header Banner
  page.drawRectangle({
    x: 0,
    y: height - 110,
    width,
    height: 110,
    color: navy,
  });

  page.drawText(data.universityName.toUpperCase(), {
    x: 48,
    y: height - 48,
    size: 16,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  page.drawText('OFFICE OF INTERNSHIP & CAREER DEVELOPMENT', {
    x: 48,
    y: height - 68,
    size: 10,
    font: fontRegular,
    color: rgb(0.84, 0.89, 0.98),
  });

  page.drawText('OFFICIAL INTERNSHIP PLACEMENT & ACCEPTANCE LETTER', {
    x: 48,
    y: height - 92,
    size: 11,
    font: fontBold,
    color: rgb(0.98, 0.82, 0.35),
  });

  // Document Metadata Strip
  page.drawRectangle({
    x: 48,
    y: height - 165,
    width: width - 96,
    height: 40,
    color: lightBg,
    borderColor: border,
    borderWidth: 1,
  });

  page.drawText(`Document Code: ${data.documentCode}`, {
    x: 60,
    y: height - 143,
    size: 9.5,
    font: fontBold,
    color: navy,
  });

  page.drawText(`Issue Date: ${formatDate(data.issuedAt)}`, {
    x: 390,
    y: height - 143,
    size: 9.5,
    font: fontRegular,
    color: slate,
  });

  page.drawText(`Verification Code: ${data.verificationCode}`, {
    x: 60,
    y: height - 157,
    size: 9,
    font: fontRegular,
    color: slate,
  });

  let y = height - 210;

  // Salutation
  page.drawText('To Whom It May Concern,', {
    x: 48,
    y,
    size: 11.5,
    font: fontBold,
    color: navy,
  });
  y -= 26;

  const introLines = [
    `This letter officially confirms that ${data.studentName} (Student ID: ${data.studentIdNumber}),`,
    `enrolled in ${data.degreeProgram} within the Department of ${data.departmentName}, has completed`,
    `all institutional approvals and required university clearances (Dormitory, Finance, and Student`,
    `Union) for official internship placement.`,
  ];

  for (const line of introLines) {
    page.drawText(line, {
      x: 48,
      y,
      size: 10.5,
      font: fontRegular,
      color: slate,
    });
    y -= 17;
  }

  y -= 18;

  // Placement Details Box
  const details = [
    ['Student Full Name', data.studentName],
    ['Student ID Number', data.studentIdNumber],
    ['Student Email', data.studentEmail],
    ['Department', data.departmentName],
    ['Degree Program', data.degreeProgram],
    ['Host Organization', data.hostOrganizationName],
    ['Program Title', data.programTitle],
    ['Program Track', data.programType],
    ['Location', data.location],
    ['Placement Period', `${formatDate(data.startDate)}  to  ${formatDate(data.endDate)}`],
  ];

  const boxHeight = details.length * 22 + 34;
  page.drawRectangle({
    x: 48,
    y: y - boxHeight,
    width: width - 96,
    height: boxHeight,
    color: lightBg,
    borderColor: border,
    borderWidth: 1,
  });

  page.drawText('PLACEMENT SUMMARY', {
    x: 62,
    y: y - 20,
    size: 10,
    font: fontBold,
    color: navy,
  });

  let rowY = y - 42;
  for (const [label, value] of details) {
    page.drawText(`${label}:`, {
      x: 62,
      y: rowY,
      size: 9.5,
      font: fontBold,
      color: slate,
    });
    page.drawText(String(value).slice(0, 58), {
      x: 205,
      y: rowY,
      size: 9.5,
      font: fontRegular,
      color: navy,
    });
    rowY -= 22;
  }

  y -= boxHeight + 32;

  const closingLines = [
    'We kindly request your organization to provide the student with the necessary professional',
    'supervision, workspace, and mentorship during the placement period. Upon completion, the',
    'assigned company advisor is invited to submit an official performance evaluation via InternLink.',
  ];

  for (const line of closingLines) {
    page.drawText(line, {
      x: 48,
      y,
      size: 10.5,
      font: fontRegular,
      color: slate,
    });
    y -= 17;
  }

  // Signature Block
  y -= 42;
  page.drawLine({
    start: { x: 48, y },
    end: { x: 245, y },
    thickness: 1,
    color: navy,
  });
  page.drawText(data.issuedByName, {
    x: 48,
    y: y - 16,
    size: 10.5,
    font: fontBold,
    color: navy,
  });
  page.drawText('Internship Officer', {
    x: 48,
    y: y - 31,
    size: 9.5,
    font: fontRegular,
    color: slate,
  });
  page.drawText(data.universityName, {
    x: 48,
    y: y - 45,
    size: 9.5,
    font: fontRegular,
    color: slate,
  });

  // Verification Footer
  page.drawLine({
    start: { x: 48, y: 68 },
    end: { x: width - 48, y: 68 },
    thickness: 0.75,
    color: border,
  });
  page.drawText(
    `Authenticity Verification: This digitally issued document can be verified at ${data.verifyUrl}`,
    {
      x: 48,
      y: 52,
      size: 8.5,
      font: fontRegular,
      color: slate,
    },
  );
  page.drawText(`Verification Code: ${data.verificationCode}  |  Document Code: ${data.documentCode}`, {
    x: 48,
    y: 38,
    size: 8.5,
    font: fontBold,
    color: navy,
  });

  return pdfDoc.save();
}
