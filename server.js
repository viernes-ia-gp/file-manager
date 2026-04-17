import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { existsSync, mkdirSync, readdirSync, statSync, rmdirSync, unlinkSync, renameSync, writeFileSync, readFileSync } from 'fs';
import { join, relative, resolve } from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const app = express();
const PORT = process.env.PORT || 9000;
const JWT_SECRET = process.env.JWT_SECRET || 'file-manager-secret-key-change-in-prod';
const ROOT_DIR = '/home/adminvps/files';
const CONFIG_FILE = join(__dirname, 'config.json');

// Ensure root directory exists
if (!existsSync(ROOT_DIR)) {
  mkdirSync(ROOT_DIR, { recursive: true });
}

app.use(cors());
app.use(express.json());

// Multer config for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = req.query.path || '/';
    const safePath = getSafePath(uploadPath);
    if (!safePath) {
      return cb(new Error('Invalid path'));
    }
    if (!existsSync(safePath)) {
      mkdirSync(safePath, { recursive: true });
    }
    cb(null, safePath);
  },
  filename: (req, file, cb) => {
    cb(null, file.originalname);
  }
});
const upload = multer({ storage });

// Helper: Get safe path within ROOT_DIR
function getSafePath(userPath) {
  if (!userPath || userPath === '/') return ROOT_DIR;
  const resolved = resolve(ROOT_DIR, userPath.replace(/^\/+/, ''));
  if (!resolved.startsWith(ROOT_DIR)) return null;
  return resolved;
}

// Helper: Load config
function loadConfig() {
  if (existsSync(CONFIG_FILE)) {
    const data = readFileSync(CONFIG_FILE, 'utf-8');
    return JSON.parse(data);
  }
  return null;
}

// Helper: Save config
function saveConfig(config) {
  writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}

// Auth middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
}

// Check if setup is needed
app.get('/api/setup-needed', (req, res) => {
  const config = loadConfig();
  res.json({ needed: !config || !config.passwordHash });
});

// Setup (first-time password)
app.post('/api/setup', (req, res) => {
  const { password } = req.body;
  if (!password || password.length < 4) {
    return res.status(400).json({ error: 'Password must be at least 4 characters' });
  }
  
  const passwordHash = bcrypt.hashSync(password, 10);
  saveConfig({ passwordHash, username: 'gerardo' });
  res.json({ success: true });
});

// Login
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const config = loadConfig();
  
  if (!config || username !== 'gerardo' || !bcrypt.compareSync(password, config.passwordHash)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  
  const token = jwt.sign({ username }, JWT_SECRET, { expiresIn: '24h' });
  res.json({ token, username });
});

// List files/folders
app.get('/api/files', authenticateToken, (req, res) => {
  const userPath = req.query.path || '/';
  const safePath = getSafePath(userPath);
  
  if (!safePath || !existsSync(safePath)) {
    return res.status(400).json({ error: 'Invalid path' });
  }
  
  try {
    const items = readdirSync(safePath).map(name => {
      const fullPath = join(safePath, name);
      const stats = statSync(fullPath);
      return {
        name,
        isDirectory: stats.isDirectory(),
        size: stats.size,
        modified: stats.mtime,
        absolutePath: fullPath,
        relativePath: relative(ROOT_DIR, fullPath)
      };
    });
    res.json({ path: userPath, items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create folder
app.post('/api/folder', authenticateToken, (req, res) => {
  const { path, name } = req.body;
  const safePath = getSafePath(path);
  
  if (!safePath || !name) {
    return res.status(400).json({ error: 'Invalid path or name' });
  }
  
  const folderPath = join(safePath, name);
  if (!folderPath.startsWith(ROOT_DIR)) {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  try {
    mkdirSync(folderPath, { recursive: true });
    res.json({ success: true, path: folderPath });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Upload file
app.post('/api/upload', authenticateToken, upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }
  res.json({ success: true, file: req.file.originalname });
});

// Download file
app.get('/api/download', authenticateToken, (req, res) => {
  const userPath = req.query.path;
  const safePath = getSafePath(userPath);
  
  if (!safePath || !existsSync(safePath) || statSync(safePath).isDirectory()) {
    return res.status(400).json({ error: 'Invalid file path' });
  }
  
  res.download(safePath);
});

// Delete file/folder
app.delete('/api/delete', authenticateToken, (req, res) => {
  const userPath = req.query.path;
  const safePath = getSafePath(userPath);
  
  if (!safePath || !existsSync(safePath)) {
    return res.status(400).json({ error: 'Invalid path' });
  }
  
  try {
    const stats = statSync(safePath);
    if (stats.isDirectory()) {
      rmdirSync(safePath, { recursive: true });
    } else {
      unlinkSync(safePath);
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Rename file/folder
app.post('/api/rename', authenticateToken, (req, res) => {
  const { path, newName } = req.body;
  const safePath = getSafePath(path);
  
  if (!safePath || !newName) {
    return res.status(400).json({ error: 'Invalid path or name' });
  }
  
  const oldFullPath = safePath;
  const parentDir = join(safePath, '..');
  const newFullPath = join(parentDir, newName);
  
  if (!newFullPath.startsWith(ROOT_DIR)) {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  if (!existsSync(oldFullPath)) {
    return res.status(404).json({ error: 'Item not found' });
  }
  
  if (existsSync(newFullPath)) {
    return res.status(400).json({ error: 'An item with that name already exists' });
  }
  
  try {
    renameSync(oldFullPath, newFullPath);
    res.json({ success: true, newPath: relative(ROOT_DIR, newFullPath) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Copy file/folder
app.post('/api/copy', authenticateToken, (req, res) => {
  const { sourcePath, destPath } = req.body;
  const safeSource = getSafePath(sourcePath);
  const safeDest = getSafePath(destPath);
  
  if (!safeSource || !safeDest) {
    return res.status(400).json({ error: 'Invalid path' });
  }
  
  if (!existsSync(safeSource)) {
    return res.status(404).json({ error: 'Source not found' });
  }
  
  const stats = statSync(safeSource);
  const itemName = safeSource.split('/').pop();
  const destFullPath = join(safeDest, itemName);
  
  if (!destFullPath.startsWith(ROOT_DIR)) {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  try {
    if (stats.isDirectory()) {
      // Recursive copy for directories
      const copyDir = (src, dst) => {
        mkdirSync(dst, { recursive: true });
        const entries = readdirSync(src);
        for (const entry of entries) {
          const srcPath = join(src, entry);
          const dstPath = join(dst, entry);
          const entryStats = statSync(srcPath);
          if (entryStats.isDirectory()) {
            copyDir(srcPath, dstPath);
          } else {
            copyFile(srcPath, dstPath);
          }
        }
      };
      const copyFile = (src, dst) => {
        const srcData = readFileSync(src);
        writeFileSync(dst, srcData);
      };
      copyDir(safeSource, destFullPath);
    } else {
      const data = readFileSync(safeSource);
      writeFileSync(destFullPath, data);
    }
    res.json({ success: true, destPath: relative(ROOT_DIR, destFullPath) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Move file/folder
app.post('/api/move', authenticateToken, (req, res) => {
  const { sourcePath, destPath } = req.body;
  const safeSource = getSafePath(sourcePath);
  const safeDest = getSafePath(destPath);
  
  if (!safeSource || !safeDest) {
    return res.status(400).json({ error: 'Invalid path' });
  }
  
  if (!existsSync(safeSource)) {
    return res.status(404).json({ error: 'Source not found' });
  }
  
  const stats = statSync(safeSource);
  const itemName = safeSource.split('/').pop();
  const destFullPath = join(safeDest, itemName);
  
  if (!destFullPath.startsWith(ROOT_DIR)) {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  try {
    renameSync(safeSource, destFullPath);
    res.json({ success: true, destPath: relative(ROOT_DIR, destFullPath) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create backup (copy with suffix)
app.post('/api/backup', authenticateToken, (req, res) => {
  const { path } = req.body;
  const safePath = getSafePath(path);
  
  if (!safePath) {
    return res.status(400).json({ error: 'Invalid path' });
  }
  
  if (!existsSync(safePath)) {
    return res.status(404).json({ error: 'Item not found' });
  }
  
  const stats = statSync(safePath);
  const parentDir = join(safePath, '..');
  const itemName = safePath.split('/').pop();
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupName = stats.isDirectory() 
    ? `${itemName}_backup_${timestamp}`
    : `${itemName.split('.')[0]}_backup_${timestamp}.${itemName.split('.').pop()}`;
  const backupPath = join(parentDir, backupName);
  
  try {
    if (stats.isDirectory()) {
      const copyDir = (src, dst) => {
        mkdirSync(dst, { recursive: true });
        const entries = readdirSync(src);
        for (const entry of entries) {
          const srcPath = join(src, entry);
          const dstPath = join(dst, entry);
          const entryStats = statSync(srcPath);
          if (entryStats.isDirectory()) {
            copyDir(srcPath, dstPath);
          } else {
            copyFile(srcPath, dstPath);
          }
        }
      };
      const copyFile = (src, dst) => {
        const srcData = readFileSync(src);
        writeFileSync(dst, srcData);
      };
      copyDir(safePath, backupPath);
    } else {
      const data = readFileSync(safePath);
      writeFileSync(backupPath, data);
    }
    res.json({ success: true, backupPath: relative(ROOT_DIR, backupPath) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Serve static files from React build
app.use(express.static(join(__dirname, 'client/dist')));

app.get('*', (req, res) => {
  res.sendFile(join(__dirname, 'client/dist/index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🔥 File Manager running on http://0.0.0.0:${PORT}`);
  console.log(`📁 Root directory: ${ROOT_DIR}`);
});
