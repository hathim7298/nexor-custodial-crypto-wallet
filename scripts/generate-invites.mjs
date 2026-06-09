#!/usr/bin/env node
/**
 * Generate invite codes with custom expiry and usage limits
 * Usage: node generate-invites.mjs [count] [uses] [expiryDays]
 * Example: node generate-invites.mjs 5 3 60
 */

import { nanoid } from 'nanoid';
import fs from 'fs';
import path from 'path';

const args = process.argv.slice(2);
const count = parseInt(args[0]) || 5;
const uses = parseInt(args[1]) || 1;
const expiryDays = parseInt(args[2]) || 30;

function generateInviteCodes(count, uses, expiryDays) {
  const codes = [];
  
  for (let i = 0; i < count; i++) {
    const code = nanoid(12).toUpperCase();
    codes.push({
      code,
      uses,
      expiryDays,
      label: `Generated Invite ${i + 1}`,
    });
  }
  
  return codes;
}

function generateSQL(codes) {
  const values = codes.map(c => {
    const expiryDate = `DATE_ADD(NOW(), INTERVAL ${c.expiryDays} DAY)`;
    return `('${c.code}', ${c.uses}, ${expiryDate}, '${c.label}', FALSE, NULL, NULL, TRUE)`;
  }).join(',\n');
  
  return `INSERT INTO invite_codes (code, uses_left, expires_at, label, is_used, used_by, used_at, active) VALUES\n${values};`;
}

function generateMarkdown(codes) {
  let md = '# Generated Invite Codes\n\n';
  md += `Generated: ${new Date().toISOString()}\n`;
  md += `Total: ${codes.length} codes\n`;
  md += `Uses per code: ${uses}\n`;
  md += `Expiry: ${expiryDays} days\n\n`;
  
  md += '| # | Code | Expiry Days | Uses | Invite URL |\n';
  md += '|---|------|-------------|------|------------|\n';
  
  codes.forEach((c, i) => {
    const url = `https://3000-ih8lt5rdl2vq2mbmi8svu-0b65993f.sg1.manus.computer/invite?code=${c.code}`;
    md += `| ${i + 1} | \`${c.code}\` | ${c.expiryDays} | ${c.uses} | [Link](${url}) |\n`;
  });
  
  md += '\n## SQL Insert Statement\n\n```sql\n';
  md += generateSQL(codes);
  md += '\n```\n';
  
  return md;
}

// Generate codes
const codes = generateInviteCodes(count, uses, expiryDays);
const sql = generateSQL(codes);
const markdown = generateMarkdown(codes);

// Output results
console.log('✅ Generated Invite Codes\n');
console.log(`Count: ${count}`);
console.log(`Uses per code: ${uses}`);
console.log(`Expiry: ${expiryDays} days\n`);

console.log('Codes:');
codes.forEach((c, i) => {
  console.log(`${i + 1}. ${c.code}`);
});

console.log('\n' + '='.repeat(60));
console.log('SQL INSERT STATEMENT:');
console.log('='.repeat(60));
console.log(sql);

// Save to files
const outputDir = './scripts/output';
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
const sqlFile = path.join(outputDir, `invites-${timestamp}.sql`);
const mdFile = path.join(outputDir, `invites-${timestamp}.md`);

fs.writeFileSync(sqlFile, sql);
fs.writeFileSync(mdFile, markdown);

console.log(`\n✅ Files saved:`);
console.log(`   SQL: ${sqlFile}`);
console.log(`   Markdown: ${mdFile}`);
