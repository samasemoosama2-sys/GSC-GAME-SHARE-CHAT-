// transfer.js
// Real TCP file transfer between two GameSaver PC instances on the same LAN.
//
// Wire protocol (kept intentionally simple, no external deps):
//   1. Sender opens a TCP connection to the receiver's transfer port.
//   2. Sender writes one JSON line (UTF-8, terminated by "\n") describing the
//      transfer: { gameName, totalSize, files: [{ relPath, size }], senderName }
//   3. Sender then writes the raw bytes of each file, back-to-back, in the
//      same order as the "files" array (no delimiters needed since sizes are known).
//   4. Receiver reads the header, then reads exactly `size` bytes per file,
//      writing each to disk, and reports progress as it goes.

const net = require('net');
const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');

const HEADER_MAX_BYTES = 1024 * 1024; // 1MB safety cap on header size

class TransferServer extends EventEmitter {
  constructor({ destinationRoot }) {
    super();
    this.destinationRoot = destinationRoot;
    this.server = null;
    this.port = 0;
  }

  start() {
    return new Promise((resolve, reject) => {
      this.server = net.createServer((socket) => this._handleIncoming(socket));
      this.server.on('error', reject);
      // port 0 = let the OS pick a free port; we advertise it via discovery
      this.server.listen(0, () => {
        this.port = this.server.address().port;
        resolve(this.port);
      });
    });
  }

  stop() {
    if (this.server) this.server.close();
  }

  _handleIncoming(socket) {
    let headerBuf = Buffer.alloc(0);
    let header = null;
    let currentFileIndex = -1;
    let currentFileStream = null;
    let bytesRemainingInFile = 0;
    let bytesReceivedTotal = 0;
    const transferId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const finishFile = () => {
      if (currentFileStream) currentFileStream.end();
      currentFileStream = null;
    };

    const startNextFile = () => {
      currentFileIndex += 1;
      if (currentFileIndex >= header.files.length) {
        // all files done
        this.emit('progress', { transferId, gameName: header.gameName, bytesReceivedTotal, totalSize: header.totalSize, done: true });
        socket.end();
        return;
      }
      const file = header.files[currentFileIndex];
      bytesRemainingInFile = file.size;
      const destPath = path.join(this.destinationRoot, safeFolderName(header.gameName), file.relPath);
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      currentFileStream = fs.createWriteStream(destPath);
    };

    socket.on('data', (chunk) => {
      if (!header) {
        headerBuf = Buffer.concat([headerBuf, chunk]);
        const newlineIdx = headerBuf.indexOf(0x0a); // "\n"
        if (newlineIdx === -1) {
          if (headerBuf.length > HEADER_MAX_BYTES) socket.destroy();
          return;
        }
        try {
          header = JSON.parse(headerBuf.slice(0, newlineIdx).toString('utf8'));
        } catch (e) {
          socket.destroy();
          return;
        }
        this.emit('incoming-start', { transferId, gameName: header.gameName, totalSize: header.totalSize, senderName: header.senderName });
        chunk = headerBuf.slice(newlineIdx + 1);
        startNextFile();
        if (chunk.length === 0) return;
      }

      let remainingChunk = chunk;
      while (remainingChunk.length > 0 && currentFileStream) {
        const take = Math.min(bytesRemainingInFile, remainingChunk.length);
        currentFileStream.write(remainingChunk.slice(0, take));
        bytesRemainingInFile -= take;
        bytesReceivedTotal += take;
        remainingChunk = remainingChunk.slice(take);

        if (bytesRemainingInFile === 0) {
          finishFile();
          startNextFile();
        }
      }

      this.emit('progress', {
        transferId,
        gameName: header.gameName,
        bytesReceivedTotal,
        totalSize: header.totalSize,
        done: false,
      });
    });

    socket.on('error', (err) => this.emit('error', err));
    socket.on('close', () => finishFile());
  }
}

function safeFolderName(name) {
  return String(name).replace(/[\\/:*?"<>|]/g, '_').trim() || 'UnnamedGame';
}

// --- Sending side ---

function sendGame({ host, port, gameName, gamePath, senderName }, onProgress) {
  return new Promise((resolve, reject) => {
    const files = listFilesRecursive(gamePath).map((absPath) => ({
      relPath: path.relative(gamePath, absPath),
      size: fs.statSync(absPath).size,
      absPath,
    }));
    const totalSize = files.reduce((sum, f) => sum + f.size, 0);

    const socket = net.createConnection({ host, port }, () => {
      const header = JSON.stringify({
        gameName,
        totalSize,
        senderName,
        files: files.map((f) => ({ relPath: f.relPath, size: f.size })),
      });
      socket.write(header + '\n');
      sendFilesSequentially(socket, files, totalSize, onProgress, resolve, reject);
    });

    socket.on('error', reject);
  });
}

function sendFilesSequentially(socket, files, totalSize, onProgress, resolve, reject) {
  let bytesSentTotal = 0;
  let index = 0;

  const sendNext = () => {
    if (index >= files.length) {
      socket.end();
      resolve({ bytesSentTotal, totalSize });
      return;
    }
    const file = files[index];
    index += 1;
    const readStream = fs.createReadStream(file.absPath);

    readStream.on('data', (chunk) => {
      bytesSentTotal += chunk.length;
      if (onProgress) onProgress({ bytesSentTotal, totalSize, done: false });
    });
    readStream.on('error', reject);
    readStream.on('end', () => sendNext());
    readStream.pipe(socket, { end: false });
  };

  sendNext();
}

function listFilesRecursive(rootPath) {
  const stat = fs.statSync(rootPath);
  if (stat.isFile()) return [rootPath];

  const results = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) results.push(full);
    }
  };
  walk(rootPath);
  return results;
}

module.exports = { TransferServer, sendGame };
