process.env.WK_RUN_SERVER = "true";
process.env.NODE_ENV ||= "production";

await import("./index");
