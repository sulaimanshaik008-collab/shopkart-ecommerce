package com.shopkart.service.email;

import com.shopkart.config.EmailProperties;
import com.shopkart.entity.EmailDeliveryStatus;
import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.UUID;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * SMTP email provider backed by environment-configured credentials.
 * Reports SKIPPED_UNCONFIGURED whenever SMTP_HOST is absent rather than claiming live delivery.
 */
@Component
public class SmtpEmailNotificationProvider implements EmailNotificationProvider {

    private static final Logger log = LoggerFactory.getLogger(SmtpEmailNotificationProvider.class);
    private final EmailProperties emailProperties;

    public SmtpEmailNotificationProvider(EmailProperties emailProperties) {
        this.emailProperties = emailProperties;
    }

    @Override
    public EmailDeliveryResult send(EmailMessage message) {
        if (!emailProperties.isEnabled()) {
            return new EmailDeliveryResult(
                    EmailDeliveryStatus.SKIPPED_UNCONFIGURED,
                    "EMAIL_DISABLED",
                    "Email notifications are disabled by configuration.",
                    null);
        }

        if (!emailProperties.isSmtpConfigured()) {
            log.info("Email notification recorded without SMTP send (SMTP_HOST unset): event={}, ref={}:{}",
                    message.eventType(), message.referenceType(), message.referenceId());
            return new EmailDeliveryResult(
                    EmailDeliveryStatus.SKIPPED_UNCONFIGURED,
                    "SMTP_UNCONFIGURED",
                    "SMTP_HOST is not configured; email recorded locally without external dispatch.",
                    null);
        }

        try {
            dispatchViaSmtp(message);
            return new EmailDeliveryResult(
                    EmailDeliveryStatus.SENT,
                    "SMTP",
                    null,
                    Instant.now());
        } catch (Exception ex) {
            log.warn("Failed to dispatch SMTP email for event={} ref={}:{}: {}",
                    message.eventType(), message.referenceType(), message.referenceId(), ex.getMessage());
            return new EmailDeliveryResult(
                    EmailDeliveryStatus.FAILED,
                    "SMTP",
                    "SMTP delivery failed: " + sanitizeError(ex.getMessage()),
                    null);
        }
    }

    private void dispatchViaSmtp(EmailMessage message) throws IOException {
        String host = emailProperties.getHost().trim();
        int port = emailProperties.getPort();
        int timeout = Math.max(1000, emailProperties.getTimeoutMs());

        try (Socket rawSocket = new Socket()) {
            rawSocket.connect(new InetSocketAddress(host, port), timeout);
            rawSocket.setSoTimeout(timeout);

            if (port == 465) {
                SSLSocketFactory sslFactory = (SSLSocketFactory) SSLSocketFactory.getDefault();
                try (SSLSocket sslSocket = (SSLSocket) sslFactory.createSocket(rawSocket, host, port, true)) {
                    sslSocket.startHandshake();
                    runSmtpConversation(sslSocket, host, message, false);
                }
            } else {
                runSmtpConversation(rawSocket, host, message, emailProperties.isStarttls());
            }
        }
    }

    private void runSmtpConversation(Socket socket, String host, EmailMessage message, boolean upgradeStartTls)
            throws IOException {
        BufferedReader reader = new BufferedReader(
                new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
        BufferedWriter writer = new BufferedWriter(
                new OutputStreamWriter(socket.getOutputStream(), StandardCharsets.UTF_8));

        expectCode(reader, 220);
        writeCommand(writer, "EHLO shopkart.local");
        expectCode(reader, 250);

        if (upgradeStartTls) {
            writeCommand(writer, "STARTTLS");
            expectCode(reader, 220);
            SSLSocketFactory sslFactory = (SSLSocketFactory) SSLSocketFactory.getDefault();
            try (SSLSocket tlsSocket = (SSLSocket) sslFactory.createSocket(socket, host, socket.getPort(), true)) {
                tlsSocket.startHandshake();
                BufferedReader tlsReader = new BufferedReader(
                        new InputStreamReader(tlsSocket.getInputStream(), StandardCharsets.UTF_8));
                BufferedWriter tlsWriter = new BufferedWriter(
                        new OutputStreamWriter(tlsSocket.getOutputStream(), StandardCharsets.UTF_8));
                writeCommand(tlsWriter, "EHLO shopkart.local");
                expectCode(tlsReader, 250);
                completeSmtpBody(tlsReader, tlsWriter, message);
                return;
            }
        }

        completeSmtpBody(reader, writer, message);
    }

    private void completeSmtpBody(BufferedReader reader, BufferedWriter writer, EmailMessage message)
            throws IOException {
        String user = emailProperties.getUsername();
        String pass = emailProperties.getPassword();
        if (user != null && !user.isBlank() && pass != null && !pass.isBlank()) {
            writeCommand(writer, "AUTH LOGIN");
            expectCode(reader, 334);
            writeCommand(writer, Base64.getEncoder().encodeToString(user.getBytes(StandardCharsets.UTF_8)));
            expectCode(reader, 334);
            writeCommand(writer, Base64.getEncoder().encodeToString(pass.getBytes(StandardCharsets.UTF_8)));
            expectCode(reader, 235);
        }

        String fromAddress = extractEmailAddress(emailProperties.getFrom());
        writeCommand(writer, "MAIL FROM:<" + fromAddress + ">");
        expectCode(reader, 250);
        writeCommand(writer, "RCPT TO:<" + extractEmailAddress(message.recipientEmail()) + ">");
        expectCode(reader, 250);
        writeCommand(writer, "DATA");
        expectCode(reader, 354);

        String boundary = "shopkart-" + UUID.randomUUID();
        StringBuilder mime = new StringBuilder();
        mime.append("From: ").append(sanitizeHeader(emailProperties.getFrom())).append("\r\n")
                .append("To: ").append(sanitizeHeader(message.recipientEmail())).append("\r\n")
                .append("Subject: ").append(sanitizeHeader(message.subject())).append("\r\n")
                .append("MIME-Version: 1.0\r\n")
                .append("Content-Type: multipart/alternative; boundary=\"").append(boundary).append("\"\r\n\r\n")
                .append("--").append(boundary).append("\r\n")
                .append("Content-Type: text/plain; charset=UTF-8\r\n\r\n")
                .append(dotStuff(message.textBody())).append("\r\n\r\n")
                .append("--").append(boundary).append("\r\n")
                .append("Content-Type: text/html; charset=UTF-8\r\n\r\n")
                .append(dotStuff(message.htmlBody())).append("\r\n\r\n")
                .append("--").append(boundary).append("--\r\n.\r\n");

        writer.write(mime.toString());
        writer.flush();
        expectCode(reader, 250);

        writeCommand(writer, "QUIT");
    }

    private void writeCommand(BufferedWriter writer, String command) throws IOException {
        writer.write(command + "\r\n");
        writer.flush();
    }

    private void expectCode(BufferedReader reader, int expectedCode) throws IOException {
        String line;
        while ((line = reader.readLine()) != null) {
            if (line.length() < 3) {
                throw new IOException("Malformed SMTP response");
            }
            if (line.length() == 3 || line.charAt(3) == ' ') {
                int code = Integer.parseInt(line.substring(0, 3));
                if (code != expectedCode) {
                    throw new IOException("Unexpected SMTP status code " + code);
                }
                return;
            }
        }
        throw new IOException("Unexpected EOF from SMTP server");
    }

    private static String extractEmailAddress(String raw) {
        if (raw == null) return "";
        String cleaned = sanitizeHeader(raw);
        int start = cleaned.indexOf('<');
        int end = cleaned.indexOf('>');
        if (start >= 0 && end > start) {
            return cleaned.substring(start + 1, end).trim();
        }
        return cleaned;
    }

    private static String sanitizeHeader(String value) {
        return value == null ? "" : value.replace("\r", "").replace("\n", "").trim();
    }

    private static String dotStuff(String body) {
        return body == null ? "" : body.replace("\r\n.", "\r\n..");
    }

    private static String sanitizeError(String msg) {
        if (msg == null) return "unknown error";
        return msg.length() > 200 ? msg.substring(0, 200) : msg;
    }
}
