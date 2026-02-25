import sgMail from '@sendgrid/mail';

let connectionSettings: any;

async function getCredentials() {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY
    ? 'repl ' + process.env.REPL_IDENTITY
    : process.env.WEB_REPL_RENEWAL
    ? 'depl ' + process.env.WEB_REPL_RENEWAL
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=sendgrid',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken,
      },
    }
  )
    .then((res) => res.json())
    .then((data) => data.items?.[0]);

  if (
    !connectionSettings ||
    !connectionSettings.settings.api_key ||
    !connectionSettings.settings.from_email
  ) {
    throw new Error('SendGrid not connected');
  }
  return {
    apiKey: connectionSettings.settings.api_key,
    email: connectionSettings.settings.from_email,
  };
}

async function getUncachableSendGridClient() {
  const { apiKey, email } = await getCredentials();
  sgMail.setApiKey(apiKey);
  return {
    client: sgMail,
    fromEmail: email,
  };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export async function sendCaseCreatedEmail(params: {
  recipientEmail: string;
  recipientName: string;
  caseTicketId: string;
  caseTitle: string;
  caseType: string;
  severity: string;
  studentName: string;
  reportedByName: string;
  schoolName: string;
}) {
  try {
    const { client, fromEmail } = await getUncachableSendGridClient();

    const safeName = escapeHtml(params.recipientName);
    const safeTicketId = escapeHtml(params.caseTicketId);
    const safeTitle = escapeHtml(params.caseTitle);
    const safeCaseType = escapeHtml(params.caseType.replace(/_/g, ' '));
    const safeSeverity = escapeHtml(params.severity);
    const safeStudent = escapeHtml(params.studentName);
    const safeReporter = escapeHtml(params.reportedByName);
    const safeSchool = escapeHtml(params.schoolName);

    const severityColors: Record<string, string> = { low: '#16a34a', medium: '#ca8a04', high: '#dc2626', critical: '#991b1b' };
    const severityColor = severityColors[params.severity] || '#6b7280';

    const msg = {
      to: params.recipientEmail,
      from: fromEmail,
      subject: `New Case Assigned - ${safeTicketId}: ${safeTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background-color: #1a1a2e; color: #ffffff; padding: 20px; text-align: center;">
            <h1 style="margin: 0; font-size: 20px;">BehaviorTrack - New Case Notification</h1>
          </div>
          <div style="padding: 20px; background-color: #f8f9fa; border: 1px solid #dee2e6;">
            <p>Dear ${safeName},</p>
            <p>A new behavior case has been submitted and requires your attention:</p>
            <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Case Number</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeTicketId}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Title</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeTitle}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Type</td>
                <td style="padding: 8px; border: 1px solid #dee2e6; text-transform: capitalize;">${safeCaseType}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Severity</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;"><span style="color: ${severityColor}; font-weight: bold; text-transform: uppercase;">${safeSeverity}</span></td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Student</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeStudent}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Reported By</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeReporter}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">School</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeSchool}</td>
              </tr>
            </table>
            <p>Please log in to BehaviorTrack to review and take action on this case.</p>
            <hr style="border: none; border-top: 1px solid #dee2e6; margin: 20px 0;" />
            <p style="color: #6c757d; font-size: 12px;">This is an automated notification from BehaviorTrack Student Behavior Management System. Please do not reply to this email.</p>
          </div>
        </div>
      `,
    };

    await client.send(msg);
    console.log(`Case created email sent to ${params.recipientEmail}`);
    return true;
  } catch (error) {
    console.error('Failed to send case created email:', error);
    return false;
  }
}

export async function sendCaseSubmittedForReviewEmail(params: {
  recipientEmail: string;
  recipientName: string;
  caseTicketId: string;
  caseTitle: string;
  severity: string;
  studentName: string;
  submittedByName: string;
  schoolName: string;
  actionSummary?: string;
}) {
  try {
    const { client, fromEmail } = await getUncachableSendGridClient();

    const safeName = escapeHtml(params.recipientName);
    const safeTicketId = escapeHtml(params.caseTicketId);
    const safeTitle = escapeHtml(params.caseTitle);
    const safeSeverity = escapeHtml(params.severity);
    const safeStudent = escapeHtml(params.studentName);
    const safeSubmitter = escapeHtml(params.submittedByName);
    const safeSchool = escapeHtml(params.schoolName);
    const safeActionSummary = params.actionSummary ? escapeHtml(params.actionSummary) : '';

    const msg = {
      to: params.recipientEmail,
      from: fromEmail,
      subject: `Case Requires VP Operations Review - ${safeTicketId}: ${safeTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background-color: #1a1a2e; color: #ffffff; padding: 20px; text-align: center;">
            <h1 style="margin: 0; font-size: 20px;">BehaviorTrack - Review Required</h1>
          </div>
          <div style="padding: 20px; background-color: #f8f9fa; border: 1px solid #dee2e6;">
            <p>Dear ${safeName},</p>
            <p>A case has been submitted for <strong>VP Operations review</strong> and requires your attention:</p>
            <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Case Number</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeTicketId}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Title</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeTitle}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Severity</td>
                <td style="padding: 8px; border: 1px solid #dee2e6; text-transform: uppercase; font-weight: bold;">${safeSeverity}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Student</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeStudent}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Submitted By</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeSubmitter}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">School</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeSchool}</td>
              </tr>
            </table>
            ${safeActionSummary ? `<p><strong>Counselor Action Summary:</strong> ${safeActionSummary}</p>` : ''}
            <p>Please log in to BehaviorTrack to review the counselor's actions, meeting information, and approve or reject this case.</p>
            <hr style="border: none; border-top: 1px solid #dee2e6; margin: 20px 0;" />
            <p style="color: #6c757d; font-size: 12px;">This is an automated notification from BehaviorTrack Student Behavior Management System. Please do not reply to this email.</p>
          </div>
        </div>
      `,
    };

    await client.send(msg);
    console.log(`Case submitted for review email sent to ${params.recipientEmail}`);
    return true;
  } catch (error) {
    console.error('Failed to send case submitted for review email:', error);
    return false;
  }
}

export async function sendMeetingNotificationEmail(params: {
  recipientEmail: string;
  recipientName: string;
  caseTicketId: string;
  caseTitle: string;
  meetingDate: string;
  meetingLocation?: string;
  meetingType: string;
  scheduledByName: string;
  agenda?: string;
}) {
  try {
    const { client, fromEmail } = await getUncachableSendGridClient();

    const meetingTypeLabel = params.meetingType === 'student_meeting' ? 'Student Meeting' : 'Parent Meeting';

    const safeName = escapeHtml(params.recipientName);
    const safeTicketId = escapeHtml(params.caseTicketId);
    const safeTitle = escapeHtml(params.caseTitle);
    const safeDate = escapeHtml(params.meetingDate);
    const safeLocation = params.meetingLocation ? escapeHtml(params.meetingLocation) : '';
    const safeScheduledBy = escapeHtml(params.scheduledByName);
    const safeAgenda = params.agenda ? escapeHtml(params.agenda) : '';

    const msg = {
      to: params.recipientEmail,
      from: fromEmail,
      subject: `Meeting Request - Case ${safeTicketId}: ${safeTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background-color: #1a1a2e; color: #ffffff; padding: 20px; text-align: center;">
            <h1 style="margin: 0; font-size: 20px;">BehaviorTrack - Meeting Notification</h1>
          </div>
          <div style="padding: 20px; background-color: #f8f9fa; border: 1px solid #dee2e6;">
            <p>Dear ${safeName},</p>
            <p>You are invited to a <strong>${meetingTypeLabel}</strong> regarding the following case:</p>
            <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Case Number</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeTicketId}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Case Title</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeTitle}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Meeting Date</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeDate}</td>
              </tr>
              ${safeLocation ? `
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Location</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeLocation}</td>
              </tr>` : ''}
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Requested By</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeScheduledBy}</td>
              </tr>
            </table>
            ${safeAgenda ? `<p><strong>Agenda:</strong> ${safeAgenda}</p>` : ''}
            <p>Please ensure your attendance at the scheduled time. If you have any questions or need to reschedule, please contact the counselor directly.</p>
            <hr style="border: none; border-top: 1px solid #dee2e6; margin: 20px 0;" />
            <p style="color: #6c757d; font-size: 12px;">This is an automated notification from BehaviorTrack Student Behavior Management System. Please do not reply to this email.</p>
          </div>
        </div>
      `,
    };

    await client.send(msg);
    console.log(`Meeting notification email sent to ${params.recipientEmail}`);
    return true;
  } catch (error) {
    console.error('Failed to send email notification:', error);
    return false;
  }
}

export async function sendPendingActionReminderEmail(params: {
  recipientEmail: string;
  recipientName: string;
  caseTicketId: string;
  caseTitle: string;
  severity: string;
  studentName: string;
  schoolName: string;
  pendingAction: string;
  daysPending: number;
  caseCreatedDate: string;
}) {
  try {
    const { client, fromEmail } = await getUncachableSendGridClient();

    const safeName = escapeHtml(params.recipientName);
    const safeTicketId = escapeHtml(params.caseTicketId);
    const safeTitle = escapeHtml(params.caseTitle);
    const safeSeverity = escapeHtml(params.severity);
    const safeStudent = escapeHtml(params.studentName);
    const safeSchool = escapeHtml(params.schoolName);
    const safePendingAction = escapeHtml(params.pendingAction);
    const safeCreatedDate = escapeHtml(params.caseCreatedDate);

    const severityColors: Record<string, string> = { low: '#16a34a', medium: '#ca8a04', high: '#dc2626', critical: '#991b1b' };
    const severityColor = severityColors[params.severity] || '#6b7280';

    const urgencyNote = params.daysPending >= 7
      ? `<p style="color: #dc2626; font-weight: bold;">⚠ This case has been pending for ${params.daysPending} day(s). Immediate attention is required.</p>`
      : params.daysPending >= 3
        ? `<p style="color: #ca8a04; font-weight: bold;">This case has been pending for ${params.daysPending} day(s). Please take action soon.</p>`
        : `<p>This case has been pending for ${params.daysPending} day(s).</p>`;

    const msg = {
      to: params.recipientEmail,
      from: fromEmail,
      subject: `Reminder: Action Required - ${safeTicketId}: ${safeTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background-color: #b45309; color: #ffffff; padding: 20px; text-align: center;">
            <h1 style="margin: 0; font-size: 20px;">BehaviorTrack - Pending Action Reminder</h1>
          </div>
          <div style="padding: 20px; background-color: #f8f9fa; border: 1px solid #dee2e6;">
            <p>Dear ${safeName},</p>
            <p>This is a reminder that the following case still requires your action: <strong>${safePendingAction}</strong></p>
            ${urgencyNote}
            <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Case Number</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeTicketId}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Title</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeTitle}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Severity</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;"><span style="color: ${severityColor}; font-weight: bold; text-transform: uppercase;">${safeSeverity}</span></td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Student</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeStudent}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">School</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeSchool}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Created On</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${safeCreatedDate}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Pending Action</td>
                <td style="padding: 8px; border: 1px solid #dee2e6; font-weight: bold; color: #b45309;">${safePendingAction}</td>
              </tr>
            </table>
            <p>Please log in to BehaviorTrack to review and take action on this case as soon as possible.</p>
            <hr style="border: none; border-top: 1px solid #dee2e6; margin: 20px 0;" />
            <p style="color: #6c757d; font-size: 12px;">This is an automated reminder from BehaviorTrack Student Behavior Management System. Please do not reply to this email.</p>
          </div>
        </div>
      `,
    };

    await client.send(msg);
    console.log(`Pending action reminder email sent to ${params.recipientEmail} for case ${params.caseTicketId}`);
    return true;
  } catch (error) {
    console.error('Failed to send pending action reminder email:', error);
    return false;
  }
}
