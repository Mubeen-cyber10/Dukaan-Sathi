const fs = require('node:fs');
const path = require('node:path');
const { memberModule, index, demoScript } = require('./submission-content');
const { prepareDatabase } = require('./prepare-database');

const root = path.join(__dirname, '..');
const output = path.join(root, 'submission');
const people = [
  ['mubeen', 'Muhammad_Mubeen_23F-3055_Final_Project'],
  ['ahmad', 'Ahmad_Abdullah_23F-3027_Final_Project']
];
const rootFiles = fs.readdirSync(root).filter(name => name.endsWith('.html'));
const files = [
  ...rootFiles, '.env.example', '.gitignore', 'vercel.json',
  'package.json', 'package-lock.json', 'README.md'
];
const directories = ['css', 'js', 'server', 'tests', 'scripts', 'docs', 'evidence', 'DukaanSaathi_Activity_PDFs'];
const dbFiles = fs.readdirSync(path.join(root, 'db')).filter(name => /\.(js|sql)$/.test(name));

async function packageOne(key, name, backup) {
  const { ZipArchive } = await import('archiver');
  const destination = path.join(output, name + '.zip');
  const stream = fs.createWriteStream(destination);
  const archive = new ZipArchive({ zlib: { level: 9 } });
  let count = 0;
  archive.on('entry', () => count++);
  archive.on('warning', error => { throw error; });
  archive.on('error', error => { throw error; });
  archive.pipe(stream);
  for (const file of files) archive.file(path.join(root, file), { name: name + '/' + file });
  for (const directory of directories) {
    archive.directory(path.join(root, directory), name + '/' + directory);
  }
  for (const file of dbFiles) archive.file(path.join(root, 'db', file), { name: name + '/db/' + file });
  archive.file(backup, { name: name + '/db/backups/' + path.basename(backup) });
  archive.append(index, { name: name + '/SUBMISSION_INDEX.md' });
  archive.append(demoScript, { name: name + '/DEMO_SCRIPT.md' });
  archive.append(memberModule(key), { name: name + '/MY_MODULE/README.md' });
  const completed = new Promise((resolve, reject) => {
    stream.once('close', resolve);
    stream.once('error', reject);
    archive.once('error', reject);
  });
  await archive.finalize();
  await completed;
  console.log(destination + ' | files=' + count + ' | bytes=' + fs.statSync(destination).size);
}

async function main() {
  fs.mkdirSync(output, { recursive: true });
  const backup = await prepareDatabase();
  for (const [key, name] of people) await packageOne(key, name, backup);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
