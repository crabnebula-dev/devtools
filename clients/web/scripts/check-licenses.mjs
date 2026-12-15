import { execFileSync } from "node:child_process";

const allowedLicenses = new Set([
  "MIT",
  "Apache-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
]);

function runPnpm(args) {
  return execFileSync("pnpm", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

const [project] = JSON.parse(runPnpm(["list", "--json", "--depth", "0"]));
const directDependencies = new Set(
  Object.entries({
    ...project.dependencies,
    ...project.devDependencies,
    ...project.optionalDependencies,
  }).map(([name, dependency]) => `${name}@${dependency.version}`),
);
const licenseGroups = JSON.parse(runPnpm(["licenses", "list", "--json"]));
const checkedDependencies = new Set();
const disallowed = [];

for (const [license, packages] of Object.entries(licenseGroups)) {
  const licenseTerms = license
    .split(/[\s()]+/)
    .filter((term) => term && term !== "AND" && term !== "OR");

  for (const { name, versions } of packages) {
    for (const version of versions) {
      const dependency = `${name}@${version}`;
      if (!directDependencies.has(dependency)) continue;

      checkedDependencies.add(dependency);
      if (
        licenseTerms.length === 0 ||
        licenseTerms.some((term) => !allowedLicenses.has(term))
      ) {
        disallowed.push({ dependency, license });
      }
    }
  }
}

const missingLicenses = [...directDependencies.keys()].filter(
  (dependency) => !checkedDependencies.has(dependency),
);

if (missingLicenses.length > 0 || disallowed.length > 0) {
  for (const dependency of missingLicenses) {
    console.error(`${dependency}: license not found`);
  }
  for (const { dependency, license } of disallowed) {
    console.error(`${dependency}: ${license}`);
  }
  process.exitCode = 1;
} else {
  console.log(
    `All ${checkedDependencies.size} direct dependencies use allowed licenses.`,
  );
}
