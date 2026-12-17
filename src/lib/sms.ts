import "server-only";

export interface SmsProvider {
  send(phone: string, text: string): Promise<void>;
}

// Для разработки: код печатается в консоль сервера.
const consoleProvider: SmsProvider = {
  async send(phone, text) {
    console.info(`[sms] ${phone}: ${text}`);
  },
};

export function getSmsProvider(): SmsProvider {
  const name = process.env.SMS_PROVIDER ?? "console";
  if (name === "console") {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_CONSOLE_SMS !== "1" && process.env.DEMO_MODE !== "1") {
      throw new Error("SMS_PROVIDER=console is not allowed in production");
    }
    return consoleProvider;
  }
  // Сюда подключается договорной SMS-сервис Казахстана, когда будет договор.
  throw new Error(`Unknown SMS_PROVIDER: ${name}`);
}
