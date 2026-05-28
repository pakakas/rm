import { rmSync, existsSync } from "node:fs";
import { resolve, relative } from "node:path";
import { encode as encodeMacro } from "../src/pap.ts" with { type: 'macro' };
import { mergeHelp } from "../src/help.ts" with { type: 'macro' };
import { encode } from "../src/pap.ts";

const papHelp = encodeMacro(mergeHelp({
  usage: "rm [options] <file...>",
  command_desc: "Remove files or directories",
  flag: ["-r", "-f", "--ascii"],
  desc: [
    "Remove directories and their contents recursively",
    "Ignore nonexistent files and arguments, never prompt",
    "Display formatted output"
  ]
}));

export function help(decoder?: (pap: string) => void) {
  if (decoder) decoder(papHelp);
  else process.stdout.write(papHelp + '\n');
}

/**
 * Validates if a path is within the workspace boundary.
 */
function isWithinBoundary(path: string): boolean {
  const root = process.cwd();
  const absolutePath = resolve(path);
  return absolutePath.startsWith(root) && absolutePath !== root;
}

export async function run(args: string[], decoder?: (pap: string) => void) {
  const isHumanHelp = args.includes('--h') || args.includes('--ha') || args.includes('--ah') || args.includes('-hasci') || args.includes('-hascii') || args.includes('--hasci') || args.includes('--hascii');

  if (args.includes('--help') || args.includes('-h') || isHumanHelp) {
    if (isHumanHelp && !decoder) {
      const { mark0ToAscii } = await import('../.internal/pakakas-konsep/markzero-ascii.ts');
      help(mark0ToAscii);
    } else {
      help(decoder);
    }
    return;
  }

  const flags = {
    recursive: args.includes("-r") || args.includes("-R"),
    force: args.includes("-f"),
    ascii: args.includes('--ascii') || args.includes('--a') || isHumanHelp,
  };

  const targets = args.filter(arg => !arg.startsWith("-"));
  if (targets.length === 0) {
    help();
    return;
  }

  const results: any[] = [];

  for (const target of targets) {
    try {
      if (!isWithinBoundary(target)) {
        throw new Error("Access denied: Path is outside of workspace or is the root.");
      }

      if (!existsSync(target)) {
        if (!flags.force) {
          throw new Error("No such file or directory");
        }
        continue;
      }

      rmSync(target, { recursive: flags.recursive, force: flags.force });
      
      results.push({
        target: target,
        status: "DELETED"
      });

    } catch (e) {
      results.push({
        target: target,
        status: "FAILED",
        error: (e as Error).message
      });
    }
  }

  if (results.length > 0) {
    // rm output is always structured to provide proof of action/failure
    const papData = encode([results]);
    if (flags.ascii && decoder) {
      decoder(papData);
    } else if (flags.ascii) {
      console.table(results);
    } else {
      process.stdout.write(papData + '\n');
    }
  }
}

if (import.meta.main) {
  run(process.argv.slice(2));
}
