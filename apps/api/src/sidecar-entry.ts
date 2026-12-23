process.env.WK_RUN_SERVER = "true";
process.env.NODE_ENV ||= "production";

console.log("WK sidecar starting...");
await import("./index");
