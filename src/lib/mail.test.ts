import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CreateEmailOptions, CreateEmailRequestOptions, CreateEmailResponse } from "resend";
import { sendEmail } from "./mail";

const { send } = vi.hoisted(() => ({
    send: vi.fn<(payload: CreateEmailOptions, options?: CreateEmailRequestOptions) => Promise<CreateEmailResponse>>(),
}));

vi.mock("resend", () => ({
    Resend: class {
        emails = { send };
    },
}));

const mail = {
    to: "student@example.test",
    subject: "Actualizacion de candidatura",
    title: "Tu candidatura",
    message: "Primera linea\nSegunda linea",
};

describe("sendEmail", () => {
    beforeEach(() => {
        send.mockReset();
        send.mockResolvedValue({ data: { id: "email-test-id" }, error: null, headers: null });
        vi.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("keeps existing callers working with undefined provider options and default INFO colors", async () => {
        expect(await sendEmail(mail)).toEqual({ success: true, id: "email-test-id" });

        const expected: CreateEmailOptions = {
            from: "Joby <no-reply@jobychetumal.online>",
            to: mail.to,
            subject: mail.subject,
            html: expect.any(String),
        };
        expect(send).toHaveBeenCalledExactlyOnceWith(expected, undefined);
        const html = send.mock.calls[0][0].html;
        expect(html).toContain(mail.title);
        expect(html).toContain(mail.message);
        expect(html).toContain("background-color:#4f46e5");
        expect(html).toContain("color:#e0e7ff");
        expect(html).not.toContain("<a href=");
    });

    it("passes idempotencyKey only in the second SDK argument", async () => {
        await sendEmail({ ...mail, idempotencyKey: "joby-outbox-test-key" });

        const options: CreateEmailRequestOptions = { idempotencyKey: "joby-outbox-test-key" };
        expect(send).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ to: mail.to }), options);
        expect(send.mock.calls[0][0]).not.toHaveProperty("idempotencyKey");
    });

    it.each([
        ["SUCCESS", "#0d9488", "#ccfbf1"],
        ["WARNING", "#d97706", "#fef3c7"],
        ["DANGER", "#dc2626", "#fee2e2"],
        ["INFO", "#4f46e5", "#e0e7ff"],
    ] as const)("preserves %s colors, message and action link", async (type, background, text) => {
        await sendEmail({
            ...mail,
            type,
            buttonText: "Ver candidatura",
            buttonUrl: "https://example.test/mis-postulaciones",
        });

        const html = send.mock.calls[0][0].html;
        expect(html).toContain(`background-color:${background}`);
        expect(html).toContain(`color:${text}`);
        expect(html).toContain(mail.title);
        expect(html).toContain(mail.message);
        expect(html).toContain('href="https://example.test/mis-postulaciones"');
        expect(html).toContain("Ver candidatura");
    });

    it("returns and logs provider failures", async () => {
        const error = { name: "validation_error", message: "Provider rejected the payload", statusCode: 422 } as const;
        send.mockResolvedValue({ data: null, error, headers: null });

        expect(await sendEmail(mail)).toEqual({ success: false, error: error.message });
        expect(console.error).toHaveBeenCalledWith("Resend Error:", error);
    });

    it("returns and logs thrown Error messages", async () => {
        const error = new Error("Provider unavailable");
        send.mockRejectedValue(error);

        expect(await sendEmail(mail)).toEqual({ success: false, error: error.message });
        expect(console.error).toHaveBeenCalledWith("Mail Dispatch Error:", error);
    });

    it.each(["unknown provider failure", null, { reason: "unexpected" }])(
        "safely handles non-Error exceptions: %j",
        async (error) => {
            send.mockRejectedValue(error);

            expect(await sendEmail(mail)).toEqual({ success: false, error: "Error al enviar el correo." });
            expect(console.error).toHaveBeenCalledWith("Mail Dispatch Error:", error);
        },
    );
});
