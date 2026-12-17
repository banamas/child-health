// Тесты работают с отдельной базой: TEST_DATABASE_URL, иначе child_health_test рядом с основной.
import "dotenv/config";

const base = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL?.replace(/\/[^/?]+(\?|$)/, "/child_health_test$1");
if (!base || !base.includes("test")) throw new Error("Set TEST_DATABASE_URL to a database whose name contains 'test'");
process.env.DATABASE_URL = base;
process.env.AUTH_SECRET ??= "test-secret-test-secret-test-secret-123";
process.env.SMS_PROVIDER = "console";
