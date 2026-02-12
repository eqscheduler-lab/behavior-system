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

    const msg = {
      to: params.recipientEmail,
      from: fromEmail,
      subject: `Meeting Request - Case ${params.caseTicketId}: ${params.caseTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background-color: #1a1a2e; color: #ffffff; padding: 20px; text-align: center;">
            <h1 style="margin: 0; font-size: 20px;">BehaviorTrack - Meeting Notification</h1>
          </div>
          <div style="padding: 20px; background-color: #f8f9fa; border: 1px solid #dee2e6;">
            <p>Dear ${params.recipientName},</p>
            <p>You are invited to a <strong>${meetingTypeLabel}</strong> regarding the following case:</p>
            <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Case Number</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${params.caseTicketId}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Case Title</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${params.caseTitle}</td>
              </tr>
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Meeting Date</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${params.meetingDate}</td>
              </tr>
              ${params.meetingLocation ? `
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Location</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${params.meetingLocation}</td>
              </tr>` : ''}
              <tr>
                <td style="padding: 8px; border: 1px solid #dee2e6; background-color: #e9ecef; font-weight: bold;">Requested By</td>
                <td style="padding: 8px; border: 1px solid #dee2e6;">${params.scheduledByName}</td>
              </tr>
            </table>
            ${params.agenda ? `<p><strong>Agenda:</strong> ${params.agenda}</p>` : ''}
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
