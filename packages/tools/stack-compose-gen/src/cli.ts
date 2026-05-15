#!/usr/bin/env node
import { Command } from "commander";
import fs from "fs";
import { generateCompose, PRESETS, PresetName } from "./index";

const program = new Command();

program
  .name("compose-gen")
  .description("Generate Docker Compose files for common full-stack setups")
  .version("1.0.0");

program
  .option("--preset <name>", `Built-in preset: ${Object.keys(PRESETS).join(", ")}`)
  .option("--services <list>", "Comma-separated service names")
  .option("--out <file>", "Write output to file (default: stdout)")
  .option("--format <fmt>", "Output format: yaml or json", "yaml")
  .action((opts) => {
    const services = opts.services?.split(",").map((s: string) => s.trim());

    const output = generateCompose({
      preset: opts.preset as PresetName | undefined,
      services,
      format: opts.format,
    });

    if (opts.out) {
      fs.writeFileSync(opts.out, output, "utf-8");
      console.log(`Wrote ${opts.out}`);
    } else {
      process.stdout.write(output);
    }
  });

program.parse();
