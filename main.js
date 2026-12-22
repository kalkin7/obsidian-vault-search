var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// node_modules/adm-zip/util/constants.js
var require_constants = __commonJS({
  "node_modules/adm-zip/util/constants.js"(exports, module2) {
    module2.exports = {
      /* The local file header */
      LOCHDR: 30,
      // LOC header size
      LOCSIG: 67324752,
      // "PK\003\004"
      LOCVER: 4,
      // version needed to extract
      LOCFLG: 6,
      // general purpose bit flag
      LOCHOW: 8,
      // compression method
      LOCTIM: 10,
      // modification time (2 bytes time, 2 bytes date)
      LOCCRC: 14,
      // uncompressed file crc-32 value
      LOCSIZ: 18,
      // compressed size
      LOCLEN: 22,
      // uncompressed size
      LOCNAM: 26,
      // filename length
      LOCEXT: 28,
      // extra field length
      /* The Data descriptor */
      EXTSIG: 134695760,
      // "PK\007\008"
      EXTHDR: 16,
      // EXT header size
      EXTCRC: 4,
      // uncompressed file crc-32 value
      EXTSIZ: 8,
      // compressed size
      EXTLEN: 12,
      // uncompressed size
      /* The central directory file header */
      CENHDR: 46,
      // CEN header size
      CENSIG: 33639248,
      // "PK\001\002"
      CENVEM: 4,
      // version made by
      CENVER: 6,
      // version needed to extract
      CENFLG: 8,
      // encrypt, decrypt flags
      CENHOW: 10,
      // compression method
      CENTIM: 12,
      // modification time (2 bytes time, 2 bytes date)
      CENCRC: 16,
      // uncompressed file crc-32 value
      CENSIZ: 20,
      // compressed size
      CENLEN: 24,
      // uncompressed size
      CENNAM: 28,
      // filename length
      CENEXT: 30,
      // extra field length
      CENCOM: 32,
      // file comment length
      CENDSK: 34,
      // volume number start
      CENATT: 36,
      // internal file attributes
      CENATX: 38,
      // external file attributes (host system dependent)
      CENOFF: 42,
      // LOC header offset
      /* The entries in the end of central directory */
      ENDHDR: 22,
      // END header size
      ENDSIG: 101010256,
      // "PK\005\006"
      ENDSUB: 8,
      // number of entries on this disk
      ENDTOT: 10,
      // total number of entries
      ENDSIZ: 12,
      // central directory size in bytes
      ENDOFF: 16,
      // offset of first CEN header
      ENDCOM: 20,
      // zip file comment length
      END64HDR: 20,
      // zip64 END header size
      END64SIG: 117853008,
      // zip64 Locator signature, "PK\006\007"
      END64START: 4,
      // number of the disk with the start of the zip64
      END64OFF: 8,
      // relative offset of the zip64 end of central directory
      END64NUMDISKS: 16,
      // total number of disks
      ZIP64SIG: 101075792,
      // zip64 signature, "PK\006\006"
      ZIP64HDR: 56,
      // zip64 record minimum size
      ZIP64LEAD: 12,
      // leading bytes at the start of the record, not counted by the value stored in ZIP64SIZE
      ZIP64SIZE: 4,
      // zip64 size of the central directory record
      ZIP64VEM: 12,
      // zip64 version made by
      ZIP64VER: 14,
      // zip64 version needed to extract
      ZIP64DSK: 16,
      // zip64 number of this disk
      ZIP64DSKDIR: 20,
      // number of the disk with the start of the record directory
      ZIP64SUB: 24,
      // number of entries on this disk
      ZIP64TOT: 32,
      // total number of entries
      ZIP64SIZB: 40,
      // zip64 central directory size in bytes
      ZIP64OFF: 48,
      // offset of start of central directory with respect to the starting disk number
      ZIP64EXTRA: 56,
      // extensible data sector
      /* Compression methods */
      STORED: 0,
      // no compression
      SHRUNK: 1,
      // shrunk
      REDUCED1: 2,
      // reduced with compression factor 1
      REDUCED2: 3,
      // reduced with compression factor 2
      REDUCED3: 4,
      // reduced with compression factor 3
      REDUCED4: 5,
      // reduced with compression factor 4
      IMPLODED: 6,
      // imploded
      // 7 reserved for Tokenizing compression algorithm
      DEFLATED: 8,
      // deflated
      ENHANCED_DEFLATED: 9,
      // enhanced deflated
      PKWARE: 10,
      // PKWare DCL imploded
      // 11 reserved by PKWARE
      BZIP2: 12,
      //  compressed using BZIP2
      // 13 reserved by PKWARE
      LZMA: 14,
      // LZMA
      // 15-17 reserved by PKWARE
      IBM_TERSE: 18,
      // compressed using IBM TERSE
      IBM_LZ77: 19,
      // IBM LZ77 z
      AES_ENCRYPT: 99,
      // WinZIP AES encryption method
      /* General purpose bit flag */
      // values can obtained with expression 2**bitnr
      FLG_ENC: 1,
      // Bit 0: encrypted file
      FLG_COMP1: 2,
      // Bit 1, compression option
      FLG_COMP2: 4,
      // Bit 2, compression option
      FLG_DESC: 8,
      // Bit 3, data descriptor
      FLG_ENH: 16,
      // Bit 4, enhanced deflating
      FLG_PATCH: 32,
      // Bit 5, indicates that the file is compressed patched data.
      FLG_STR: 64,
      // Bit 6, strong encryption (patented)
      // Bits 7-10: Currently unused.
      FLG_EFS: 2048,
      // Bit 11: Language encoding flag (EFS)
      // Bit 12: Reserved by PKWARE for enhanced compression.
      // Bit 13: encrypted the Central Directory (patented).
      // Bits 14-15: Reserved by PKWARE.
      FLG_MSK: 4096,
      // mask header values
      /* Load type */
      FILE: 2,
      BUFFER: 1,
      NONE: 0,
      /* 4.5 Extensible data fields */
      EF_ID: 0,
      EF_SIZE: 2,
      /* Header IDs */
      ID_ZIP64: 1,
      ID_AVINFO: 7,
      ID_PFS: 8,
      ID_OS2: 9,
      ID_NTFS: 10,
      ID_OPENVMS: 12,
      ID_UNIX: 13,
      ID_FORK: 14,
      ID_PATCH: 15,
      ID_X509_PKCS7: 20,
      ID_X509_CERTID_F: 21,
      ID_X509_CERTID_C: 22,
      ID_STRONGENC: 23,
      ID_RECORD_MGT: 24,
      ID_X509_PKCS7_RL: 25,
      ID_IBM1: 101,
      ID_IBM2: 102,
      ID_POSZIP: 18064,
      EF_ZIP64_OR_32: 4294967295,
      EF_ZIP64_OR_16: 65535,
      EF_ZIP64_SUNCOMP: 0,
      EF_ZIP64_SCOMP: 8,
      EF_ZIP64_RHO: 16,
      EF_ZIP64_DSN: 24
    };
  }
});

// node_modules/adm-zip/util/errors.js
var require_errors = __commonJS({
  "node_modules/adm-zip/util/errors.js"(exports) {
    var errors = {
      /* Header error messages */
      INVALID_LOC: "Invalid LOC header (bad signature)",
      INVALID_CEN: "Invalid CEN header (bad signature)",
      INVALID_END: "Invalid END header (bad signature)",
      /* Descriptor */
      DESCRIPTOR_NOT_EXIST: "No descriptor present",
      DESCRIPTOR_UNKNOWN: "Unknown descriptor format",
      DESCRIPTOR_FAULTY: "Descriptor data is malformed",
      /* ZipEntry error messages*/
      NO_DATA: "Nothing to decompress",
      BAD_CRC: "CRC32 checksum failed {0}",
      FILE_IN_THE_WAY: "There is a file in the way: {0}",
      UNKNOWN_METHOD: "Invalid/unsupported compression method",
      /* Inflater error messages */
      AVAIL_DATA: "inflate::Available inflate data did not terminate",
      INVALID_DISTANCE: "inflate::Invalid literal/length or distance code in fixed or dynamic block",
      TO_MANY_CODES: "inflate::Dynamic block code description: too many length or distance codes",
      INVALID_REPEAT_LEN: "inflate::Dynamic block code description: repeat more than specified lengths",
      INVALID_REPEAT_FIRST: "inflate::Dynamic block code description: repeat lengths with no first length",
      INCOMPLETE_CODES: "inflate::Dynamic block code description: code lengths codes incomplete",
      INVALID_DYN_DISTANCE: "inflate::Dynamic block code description: invalid distance code lengths",
      INVALID_CODES_LEN: "inflate::Dynamic block code description: invalid literal/length code lengths",
      INVALID_STORE_BLOCK: "inflate::Stored block length did not match one's complement",
      INVALID_BLOCK_TYPE: "inflate::Invalid block type (type == 3)",
      /* ADM-ZIP error messages */
      CANT_EXTRACT_FILE: "Could not extract the file",
      CANT_OVERRIDE: "Target file already exists",
      DISK_ENTRY_TOO_LARGE: "Number of disk entries is too large",
      NO_ZIP: "No zip file was loaded",
      NO_ENTRY: "Entry doesn't exist",
      DIRECTORY_CONTENT_ERROR: "A directory cannot have content",
      FILE_NOT_FOUND: 'File not found: "{0}"',
      NOT_IMPLEMENTED: "Not implemented",
      INVALID_FILENAME: "Invalid filename",
      INVALID_FORMAT: "Invalid or unsupported zip format. No END header found",
      INVALID_PASS_PARAM: "Incompatible password parameter",
      WRONG_PASSWORD: "Wrong Password",
      /* ADM-ZIP */
      COMMENT_TOO_LONG: "Comment is too long",
      // Comment can be max 65535 bytes long (NOTE: some non-US characters may take more space)
      EXTRA_FIELD_PARSE_ERROR: "Extra field parsing error"
    };
    function E(message) {
      return function(...args) {
        if (args.length) {
          message = message.replace(/\{(\d)\}/g, (_, n) => args[n] || "");
        }
        return new Error("ADM-ZIP: " + message);
      };
    }
    for (const msg of Object.keys(errors)) {
      exports[msg] = E(errors[msg]);
    }
  }
});

// node_modules/adm-zip/util/utils.js
var require_utils = __commonJS({
  "node_modules/adm-zip/util/utils.js"(exports, module2) {
    var fsystem = require("fs");
    var pth = require("path");
    var Constants = require_constants();
    var Errors = require_errors();
    var isWin = typeof process === "object" && "win32" === process.platform;
    var is_Obj = (obj) => typeof obj === "object" && obj !== null;
    var crcTable = new Uint32Array(256).map((t, c) => {
      for (let k = 0; k < 8; k++) {
        if ((c & 1) !== 0) {
          c = 3988292384 ^ c >>> 1;
        } else {
          c >>>= 1;
        }
      }
      return c >>> 0;
    });
    function Utils(opts) {
      this.sep = pth.sep;
      this.fs = fsystem;
      if (is_Obj(opts)) {
        if (is_Obj(opts.fs) && typeof opts.fs.statSync === "function") {
          this.fs = opts.fs;
        }
      }
    }
    module2.exports = Utils;
    Utils.prototype.makeDir = function(folder) {
      const self = this;
      function mkdirSync(fpath) {
        let resolvedPath = fpath.split(self.sep)[0];
        fpath.split(self.sep).forEach(function(name) {
          if (!name || name.substr(-1, 1) === ":") return;
          resolvedPath += self.sep + name;
          var stat;
          try {
            stat = self.fs.statSync(resolvedPath);
          } catch (e) {
            if (e.message && e.message.startsWith("ENOENT")) {
              self.fs.mkdirSync(resolvedPath);
            } else {
              throw e;
            }
          }
          if (stat && stat.isFile()) throw Errors.FILE_IN_THE_WAY(`"${resolvedPath}"`);
        });
      }
      mkdirSync(folder);
    };
    Utils.prototype.writeFileTo = function(path5, content, overwrite, attr) {
      const self = this;
      if (self.fs.existsSync(path5)) {
        if (!overwrite) return false;
        var stat = self.fs.statSync(path5);
        if (stat.isDirectory()) {
          return false;
        }
      }
      var folder = pth.dirname(path5);
      if (!self.fs.existsSync(folder)) {
        self.makeDir(folder);
      }
      var fd;
      try {
        fd = self.fs.openSync(path5, "w", 438);
      } catch (e) {
        self.fs.chmodSync(path5, 438);
        fd = self.fs.openSync(path5, "w", 438);
      }
      if (fd) {
        try {
          self.fs.writeSync(fd, content, 0, content.length, 0);
        } finally {
          self.fs.closeSync(fd);
        }
      }
      self.fs.chmodSync(path5, attr || 438);
      return true;
    };
    Utils.prototype.writeFileToAsync = function(path5, content, overwrite, attr, callback) {
      if (typeof attr === "function") {
        callback = attr;
        attr = void 0;
      }
      const self = this;
      self.fs.exists(path5, function(exist) {
        if (exist && !overwrite) return callback(false);
        self.fs.stat(path5, function(err, stat) {
          if (exist && stat.isDirectory()) {
            return callback(false);
          }
          var folder = pth.dirname(path5);
          self.fs.exists(folder, function(exists) {
            if (!exists) self.makeDir(folder);
            self.fs.open(path5, "w", 438, function(err2, fd) {
              if (err2) {
                self.fs.chmod(path5, 438, function() {
                  self.fs.open(path5, "w", 438, function(err3, fd2) {
                    self.fs.write(fd2, content, 0, content.length, 0, function() {
                      self.fs.close(fd2, function() {
                        self.fs.chmod(path5, attr || 438, function() {
                          callback(true);
                        });
                      });
                    });
                  });
                });
              } else if (fd) {
                self.fs.write(fd, content, 0, content.length, 0, function() {
                  self.fs.close(fd, function() {
                    self.fs.chmod(path5, attr || 438, function() {
                      callback(true);
                    });
                  });
                });
              } else {
                self.fs.chmod(path5, attr || 438, function() {
                  callback(true);
                });
              }
            });
          });
        });
      });
    };
    Utils.prototype.findFiles = function(path5) {
      const self = this;
      function findSync(dir, pattern, recursive) {
        if (typeof pattern === "boolean") {
          recursive = pattern;
          pattern = void 0;
        }
        let files = [];
        self.fs.readdirSync(dir).forEach(function(file) {
          const path6 = pth.join(dir, file);
          const stat = self.fs.statSync(path6);
          if (!pattern || pattern.test(path6)) {
            files.push(pth.normalize(path6) + (stat.isDirectory() ? self.sep : ""));
          }
          if (stat.isDirectory() && recursive) files = files.concat(findSync(path6, pattern, recursive));
        });
        return files;
      }
      return findSync(path5, void 0, true);
    };
    Utils.prototype.findFilesAsync = function(dir, cb) {
      const self = this;
      let results = [];
      self.fs.readdir(dir, function(err, list) {
        if (err) return cb(err);
        let list_length = list.length;
        if (!list_length) return cb(null, results);
        list.forEach(function(file) {
          file = pth.join(dir, file);
          self.fs.stat(file, function(err2, stat) {
            if (err2) return cb(err2);
            if (stat) {
              results.push(pth.normalize(file) + (stat.isDirectory() ? self.sep : ""));
              if (stat.isDirectory()) {
                self.findFilesAsync(file, function(err3, res) {
                  if (err3) return cb(err3);
                  results = results.concat(res);
                  if (!--list_length) cb(null, results);
                });
              } else {
                if (!--list_length) cb(null, results);
              }
            }
          });
        });
      });
    };
    Utils.prototype.getAttributes = function() {
    };
    Utils.prototype.setAttributes = function() {
    };
    Utils.crc32update = function(crc, byte) {
      return crcTable[(crc ^ byte) & 255] ^ crc >>> 8;
    };
    Utils.crc32 = function(buf) {
      if (typeof buf === "string") {
        buf = Buffer.from(buf, "utf8");
      }
      let len = buf.length;
      let crc = ~0;
      for (let off = 0; off < len; ) crc = Utils.crc32update(crc, buf[off++]);
      return ~crc >>> 0;
    };
    Utils.methodToString = function(method) {
      switch (method) {
        case Constants.STORED:
          return "STORED (" + method + ")";
        case Constants.DEFLATED:
          return "DEFLATED (" + method + ")";
        default:
          return "UNSUPPORTED (" + method + ")";
      }
    };
    Utils.canonical = function(path5) {
      if (!path5) return "";
      const safeSuffix = pth.posix.normalize("/" + path5.split("\\").join("/"));
      return pth.join(".", safeSuffix);
    };
    Utils.zipnamefix = function(path5) {
      if (!path5) return "";
      const safeSuffix = pth.posix.normalize("/" + path5.split("\\").join("/"));
      return pth.posix.join(".", safeSuffix);
    };
    Utils.findLast = function(arr, callback) {
      if (!Array.isArray(arr)) throw new TypeError("arr is not array");
      const len = arr.length >>> 0;
      for (let i = len - 1; i >= 0; i--) {
        if (callback(arr[i], i, arr)) {
          return arr[i];
        }
      }
      return void 0;
    };
    Utils.sanitize = function(prefix, name) {
      prefix = pth.resolve(pth.normalize(prefix));
      var parts = name.split("/");
      for (var i = 0, l = parts.length; i < l; i++) {
        var path5 = pth.normalize(pth.join(prefix, parts.slice(i, l).join(pth.sep)));
        if (path5 === prefix || path5.startsWith(prefix + pth.sep)) {
          return path5;
        }
      }
      return pth.normalize(pth.join(prefix, pth.basename(name)));
    };
    Utils.toBuffer = function toBuffer(input, encoder) {
      if (Buffer.isBuffer(input)) {
        return input;
      } else if (input instanceof Uint8Array) {
        return Buffer.from(input);
      } else {
        return typeof input === "string" ? encoder(input) : Buffer.alloc(0);
      }
    };
    Utils.readBigUInt64LE = function(buffer, index) {
      const lo = buffer.readUInt32LE(index);
      const hi = buffer.readUInt32LE(index + 4);
      return hi * 4294967296 + lo;
    };
    Utils.writeBigUInt64LE = function(buffer, value, index) {
      const lo = value >>> 0;
      const hi = Math.floor(value / 4294967296) >>> 0;
      buffer.writeUInt32LE(lo, index);
      buffer.writeUInt32LE(hi, index + 4);
    };
    Utils.fromDOS2Date = function(val) {
      return new Date((val >> 25 & 127) + 1980, Math.max((val >> 21 & 15) - 1, 0), Math.max(val >> 16 & 31, 1), val >> 11 & 31, val >> 5 & 63, (val & 31) << 1);
    };
    Utils.fromDate2DOS = function(val) {
      let date = 0;
      let time = 0;
      if (val.getFullYear() > 1979) {
        date = (val.getFullYear() - 1980 & 127) << 9 | val.getMonth() + 1 << 5 | val.getDate();
        time = val.getHours() << 11 | val.getMinutes() << 5 | val.getSeconds() >> 1;
      }
      return date << 16 | time;
    };
    Utils.isWin = isWin;
    Utils.crcTable = crcTable;
  }
});

// node_modules/adm-zip/util/fattr.js
var require_fattr = __commonJS({
  "node_modules/adm-zip/util/fattr.js"(exports, module2) {
    var pth = require("path");
    module2.exports = function(path5, { fs: fs2 }) {
      var _path = path5 || "", _obj = newAttr(), _stat = null;
      function newAttr() {
        return {
          directory: false,
          readonly: false,
          hidden: false,
          executable: false,
          mtime: 0,
          atime: 0
        };
      }
      if (_path && fs2.existsSync(_path)) {
        _stat = fs2.statSync(_path);
        _obj.directory = _stat.isDirectory();
        _obj.mtime = _stat.mtime;
        _obj.atime = _stat.atime;
        _obj.executable = (73 & _stat.mode) !== 0;
        _obj.readonly = (128 & _stat.mode) === 0;
        _obj.hidden = pth.basename(_path)[0] === ".";
      } else {
        console.warn("Invalid path: " + _path);
      }
      return {
        get directory() {
          return _obj.directory;
        },
        get readOnly() {
          return _obj.readonly;
        },
        get hidden() {
          return _obj.hidden;
        },
        get mtime() {
          return _obj.mtime;
        },
        get atime() {
          return _obj.atime;
        },
        get executable() {
          return _obj.executable;
        },
        decodeAttributes: function() {
        },
        encodeAttributes: function() {
        },
        toJSON: function() {
          return {
            path: _path,
            isDirectory: _obj.directory,
            isReadOnly: _obj.readonly,
            isHidden: _obj.hidden,
            isExecutable: _obj.executable,
            mTime: _obj.mtime,
            aTime: _obj.atime
          };
        },
        toString: function() {
          return JSON.stringify(this.toJSON(), null, "	");
        }
      };
    };
  }
});

// node_modules/adm-zip/util/decoder.js
var require_decoder = __commonJS({
  "node_modules/adm-zip/util/decoder.js"(exports, module2) {
    module2.exports = {
      efs: true,
      encode: (data) => Buffer.from(data, "utf8"),
      decode: (data) => data.toString("utf8")
    };
  }
});

// node_modules/adm-zip/util/index.js
var require_util = __commonJS({
  "node_modules/adm-zip/util/index.js"(exports, module2) {
    module2.exports = require_utils();
    module2.exports.Constants = require_constants();
    module2.exports.Errors = require_errors();
    module2.exports.FileAttr = require_fattr();
    module2.exports.decoder = require_decoder();
  }
});

// node_modules/adm-zip/headers/entryHeader.js
var require_entryHeader = __commonJS({
  "node_modules/adm-zip/headers/entryHeader.js"(exports, module2) {
    var Utils = require_util();
    var Constants = Utils.Constants;
    module2.exports = function() {
      var _verMade = 20, _version = 10, _flags = 0, _method = 0, _time = 0, _crc = 0, _compressedSize = 0, _size = 0, _fnameLen = 0, _extraLen = 0, _comLen = 0, _diskStart = 0, _inattr = 0, _attr = 0, _offset = 0;
      _verMade |= Utils.isWin ? 2560 : 768;
      _flags |= Constants.FLG_EFS;
      const _localHeader = {
        extraLen: 0
      };
      const uint32 = (val) => Math.max(0, val) >>> 0;
      const uint16 = (val) => Math.max(0, val) & 65535;
      const uint8 = (val) => Math.max(0, val) & 255;
      _time = Utils.fromDate2DOS(/* @__PURE__ */ new Date());
      return {
        get made() {
          return _verMade;
        },
        set made(val) {
          _verMade = val;
        },
        get version() {
          return _version;
        },
        set version(val) {
          _version = val;
        },
        get flags() {
          return _flags;
        },
        set flags(val) {
          _flags = val;
        },
        get flags_efs() {
          return (_flags & Constants.FLG_EFS) > 0;
        },
        set flags_efs(val) {
          if (val) {
            _flags |= Constants.FLG_EFS;
          } else {
            _flags &= ~Constants.FLG_EFS;
          }
        },
        get flags_desc() {
          return (_flags & Constants.FLG_DESC) > 0;
        },
        set flags_desc(val) {
          if (val) {
            _flags |= Constants.FLG_DESC;
          } else {
            _flags &= ~Constants.FLG_DESC;
          }
        },
        get method() {
          return _method;
        },
        set method(val) {
          switch (val) {
            case Constants.STORED:
              this.version = 10;
              break;
            case Constants.DEFLATED:
            default:
              this.version = 20;
          }
          _method = val;
        },
        get time() {
          return Utils.fromDOS2Date(this.timeval);
        },
        set time(val) {
          val = new Date(val);
          this.timeval = Utils.fromDate2DOS(val);
        },
        get timeval() {
          return _time;
        },
        set timeval(val) {
          _time = uint32(val);
        },
        get timeHighByte() {
          return uint8(_time >>> 8);
        },
        get crc() {
          return _crc;
        },
        set crc(val) {
          _crc = uint32(val);
        },
        get compressedSize() {
          return _compressedSize;
        },
        set compressedSize(val) {
          _compressedSize = uint32(val);
        },
        get size() {
          return _size;
        },
        set size(val) {
          _size = uint32(val);
        },
        get fileNameLength() {
          return _fnameLen;
        },
        set fileNameLength(val) {
          _fnameLen = val;
        },
        get extraLength() {
          return _extraLen;
        },
        set extraLength(val) {
          _extraLen = val;
        },
        get extraLocalLength() {
          return _localHeader.extraLen;
        },
        set extraLocalLength(val) {
          _localHeader.extraLen = val;
        },
        get commentLength() {
          return _comLen;
        },
        set commentLength(val) {
          _comLen = val;
        },
        get diskNumStart() {
          return _diskStart;
        },
        set diskNumStart(val) {
          _diskStart = uint32(val);
        },
        get inAttr() {
          return _inattr;
        },
        set inAttr(val) {
          _inattr = uint32(val);
        },
        get attr() {
          return _attr;
        },
        set attr(val) {
          _attr = uint32(val);
        },
        // get Unix file permissions
        get fileAttr() {
          return (_attr || 0) >> 16 & 4095;
        },
        get offset() {
          return _offset;
        },
        set offset(val) {
          _offset = uint32(val);
        },
        get encrypted() {
          return (_flags & Constants.FLG_ENC) === Constants.FLG_ENC;
        },
        get centralHeaderSize() {
          return Constants.CENHDR + _fnameLen + _extraLen + _comLen;
        },
        get realDataOffset() {
          return _offset + Constants.LOCHDR + _localHeader.fnameLen + _localHeader.extraLen;
        },
        get localHeader() {
          return _localHeader;
        },
        loadLocalHeaderFromBinary: function(input) {
          var data = input.slice(_offset, _offset + Constants.LOCHDR);
          if (data.readUInt32LE(0) !== Constants.LOCSIG) {
            throw Utils.Errors.INVALID_LOC();
          }
          _localHeader.version = data.readUInt16LE(Constants.LOCVER);
          _localHeader.flags = data.readUInt16LE(Constants.LOCFLG);
          _localHeader.flags_desc = (_localHeader.flags & Constants.FLG_DESC) > 0;
          _localHeader.method = data.readUInt16LE(Constants.LOCHOW);
          _localHeader.time = data.readUInt32LE(Constants.LOCTIM);
          _localHeader.crc = data.readUInt32LE(Constants.LOCCRC);
          _localHeader.compressedSize = data.readUInt32LE(Constants.LOCSIZ);
          _localHeader.size = data.readUInt32LE(Constants.LOCLEN);
          _localHeader.fnameLen = data.readUInt16LE(Constants.LOCNAM);
          _localHeader.extraLen = data.readUInt16LE(Constants.LOCEXT);
          const extraStart = _offset + Constants.LOCHDR + _localHeader.fnameLen;
          const extraEnd = extraStart + _localHeader.extraLen;
          return input.slice(extraStart, extraEnd);
        },
        loadFromBinary: function(data) {
          if (data.length !== Constants.CENHDR || data.readUInt32LE(0) !== Constants.CENSIG) {
            throw Utils.Errors.INVALID_CEN();
          }
          _verMade = data.readUInt16LE(Constants.CENVEM);
          _version = data.readUInt16LE(Constants.CENVER);
          _flags = data.readUInt16LE(Constants.CENFLG);
          _method = data.readUInt16LE(Constants.CENHOW);
          _time = data.readUInt32LE(Constants.CENTIM);
          _crc = data.readUInt32LE(Constants.CENCRC);
          _compressedSize = data.readUInt32LE(Constants.CENSIZ);
          _size = data.readUInt32LE(Constants.CENLEN);
          _fnameLen = data.readUInt16LE(Constants.CENNAM);
          _extraLen = data.readUInt16LE(Constants.CENEXT);
          _comLen = data.readUInt16LE(Constants.CENCOM);
          _diskStart = data.readUInt16LE(Constants.CENDSK);
          _inattr = data.readUInt16LE(Constants.CENATT);
          _attr = data.readUInt32LE(Constants.CENATX);
          _offset = data.readUInt32LE(Constants.CENOFF);
        },
        localHeaderToBinary: function() {
          var data = Buffer.alloc(Constants.LOCHDR);
          data.writeUInt32LE(Constants.LOCSIG, 0);
          data.writeUInt16LE(_version, Constants.LOCVER);
          data.writeUInt16LE(_flags & ~Constants.FLG_DESC, Constants.LOCFLG);
          data.writeUInt16LE(_method, Constants.LOCHOW);
          data.writeUInt32LE(_time, Constants.LOCTIM);
          data.writeUInt32LE(_crc, Constants.LOCCRC);
          data.writeUInt32LE(_compressedSize, Constants.LOCSIZ);
          data.writeUInt32LE(_size, Constants.LOCLEN);
          data.writeUInt16LE(_fnameLen, Constants.LOCNAM);
          data.writeUInt16LE(_localHeader.extraLen, Constants.LOCEXT);
          return data;
        },
        centralHeaderToBinary: function() {
          var data = Buffer.alloc(Constants.CENHDR + _fnameLen + _extraLen + _comLen);
          data.writeUInt32LE(Constants.CENSIG, 0);
          data.writeUInt16LE(_verMade, Constants.CENVEM);
          data.writeUInt16LE(_version, Constants.CENVER);
          data.writeUInt16LE(_flags & ~Constants.FLG_DESC, Constants.CENFLG);
          data.writeUInt16LE(_method, Constants.CENHOW);
          data.writeUInt32LE(_time, Constants.CENTIM);
          data.writeUInt32LE(_crc, Constants.CENCRC);
          data.writeUInt32LE(_compressedSize, Constants.CENSIZ);
          data.writeUInt32LE(_size, Constants.CENLEN);
          data.writeUInt16LE(_fnameLen, Constants.CENNAM);
          data.writeUInt16LE(_extraLen, Constants.CENEXT);
          data.writeUInt16LE(_comLen, Constants.CENCOM);
          data.writeUInt16LE(_diskStart, Constants.CENDSK);
          data.writeUInt16LE(_inattr, Constants.CENATT);
          data.writeUInt32LE(_attr, Constants.CENATX);
          data.writeUInt32LE(_offset, Constants.CENOFF);
          return data;
        },
        toJSON: function() {
          const bytes = function(nr) {
            return nr + " bytes";
          };
          return {
            made: _verMade,
            version: _version,
            flags: _flags,
            method: Utils.methodToString(_method),
            time: this.time,
            crc: "0x" + _crc.toString(16).toUpperCase(),
            compressedSize: bytes(_compressedSize),
            size: bytes(_size),
            fileNameLength: bytes(_fnameLen),
            extraLength: bytes(_extraLen),
            commentLength: bytes(_comLen),
            diskNumStart: _diskStart,
            inAttr: _inattr,
            attr: _attr,
            offset: _offset,
            centralHeaderSize: bytes(Constants.CENHDR + _fnameLen + _extraLen + _comLen)
          };
        },
        toString: function() {
          return JSON.stringify(this.toJSON(), null, "	");
        }
      };
    };
  }
});

// node_modules/adm-zip/headers/mainHeader.js
var require_mainHeader = __commonJS({
  "node_modules/adm-zip/headers/mainHeader.js"(exports, module2) {
    var Utils = require_util();
    var Constants = Utils.Constants;
    module2.exports = function() {
      var _volumeEntries = 0, _totalEntries = 0, _size = 0, _offset = 0, _commentLength = 0;
      const needsZip64 = () => _volumeEntries > Constants.EF_ZIP64_OR_16 || _totalEntries > Constants.EF_ZIP64_OR_16 || _size > Constants.EF_ZIP64_OR_32 || _offset > Constants.EF_ZIP64_OR_32;
      return {
        get diskEntries() {
          return _volumeEntries;
        },
        set diskEntries(val) {
          _volumeEntries = _totalEntries = val;
        },
        get totalEntries() {
          return _totalEntries;
        },
        set totalEntries(val) {
          _totalEntries = _volumeEntries = val;
        },
        get size() {
          return _size;
        },
        set size(val) {
          _size = val;
        },
        get offset() {
          return _offset;
        },
        set offset(val) {
          _offset = val;
        },
        get commentLength() {
          return _commentLength;
        },
        set commentLength(val) {
          _commentLength = val;
        },
        get mainHeaderSize() {
          return (needsZip64() ? Constants.ZIP64HDR + Constants.END64HDR : 0) + Constants.ENDHDR + _commentLength;
        },
        loadFromBinary: function(data) {
          if ((data.length !== Constants.ENDHDR || data.readUInt32LE(0) !== Constants.ENDSIG) && (data.length < Constants.ZIP64HDR || data.readUInt32LE(0) !== Constants.ZIP64SIG)) {
            throw Utils.Errors.INVALID_END();
          }
          if (data.readUInt32LE(0) === Constants.ENDSIG) {
            _volumeEntries = data.readUInt16LE(Constants.ENDSUB);
            _totalEntries = data.readUInt16LE(Constants.ENDTOT);
            _size = data.readUInt32LE(Constants.ENDSIZ);
            _offset = data.readUInt32LE(Constants.ENDOFF);
            _commentLength = data.readUInt16LE(Constants.ENDCOM);
          } else {
            _volumeEntries = Utils.readBigUInt64LE(data, Constants.ZIP64SUB);
            _totalEntries = Utils.readBigUInt64LE(data, Constants.ZIP64TOT);
            _size = Utils.readBigUInt64LE(data, Constants.ZIP64SIZB);
            _offset = Utils.readBigUInt64LE(data, Constants.ZIP64OFF);
            _commentLength = 0;
          }
        },
        toBinary: function() {
          if (!needsZip64()) {
            var b = Buffer.alloc(Constants.ENDHDR + _commentLength);
            b.writeUInt32LE(Constants.ENDSIG, 0);
            b.writeUInt32LE(0, 4);
            b.writeUInt16LE(_volumeEntries, Constants.ENDSUB);
            b.writeUInt16LE(_totalEntries, Constants.ENDTOT);
            b.writeUInt32LE(_size, Constants.ENDSIZ);
            b.writeUInt32LE(_offset, Constants.ENDOFF);
            b.writeUInt16LE(_commentLength, Constants.ENDCOM);
            b.fill(" ", Constants.ENDHDR);
            return b;
          }
          var b = Buffer.alloc(this.mainHeaderSize);
          let offset = 0;
          b.writeUInt32LE(Constants.ZIP64SIG, offset);
          Utils.writeBigUInt64LE(b, Constants.ZIP64HDR - Constants.ZIP64LEAD, offset + Constants.ZIP64SIZE);
          b.writeUInt16LE(45, offset + Constants.ZIP64VEM);
          b.writeUInt16LE(45, offset + Constants.ZIP64VER);
          b.writeUInt32LE(0, offset + Constants.ZIP64DSK);
          b.writeUInt32LE(0, offset + Constants.ZIP64DSKDIR);
          Utils.writeBigUInt64LE(b, _volumeEntries, offset + Constants.ZIP64SUB);
          Utils.writeBigUInt64LE(b, _totalEntries, offset + Constants.ZIP64TOT);
          Utils.writeBigUInt64LE(b, _size, offset + Constants.ZIP64SIZB);
          Utils.writeBigUInt64LE(b, _offset, offset + Constants.ZIP64OFF);
          const zip64EndOffset = _offset + _size;
          offset += Constants.ZIP64HDR;
          b.writeUInt32LE(Constants.END64SIG, offset);
          b.writeUInt32LE(0, offset + Constants.END64START);
          Utils.writeBigUInt64LE(b, zip64EndOffset, offset + Constants.END64OFF);
          b.writeUInt32LE(1, offset + Constants.END64NUMDISKS);
          offset += Constants.END64HDR;
          b.writeUInt32LE(Constants.ENDSIG, offset);
          b.writeUInt32LE(0, offset + 4);
          b.writeUInt16LE(Math.min(_volumeEntries, Constants.EF_ZIP64_OR_16), offset + Constants.ENDSUB);
          b.writeUInt16LE(Math.min(_totalEntries, Constants.EF_ZIP64_OR_16), offset + Constants.ENDTOT);
          b.writeUInt32LE(Math.min(_size, Constants.EF_ZIP64_OR_32), offset + Constants.ENDSIZ);
          b.writeUInt32LE(Math.min(_offset, Constants.EF_ZIP64_OR_32), offset + Constants.ENDOFF);
          b.writeUInt16LE(_commentLength, offset + Constants.ENDCOM);
          b.fill(" ", offset + Constants.ENDHDR);
          return b;
        },
        toJSON: function() {
          const offset = function(nr, len) {
            let offs = nr.toString(16).toUpperCase();
            while (offs.length < len) offs = "0" + offs;
            return "0x" + offs;
          };
          return {
            diskEntries: _volumeEntries,
            totalEntries: _totalEntries,
            size: _size + " bytes",
            offset: offset(_offset, 4),
            commentLength: _commentLength
          };
        },
        toString: function() {
          return JSON.stringify(this.toJSON(), null, "	");
        }
      };
    };
  }
});

// node_modules/adm-zip/headers/index.js
var require_headers = __commonJS({
  "node_modules/adm-zip/headers/index.js"(exports) {
    exports.EntryHeader = require_entryHeader();
    exports.MainHeader = require_mainHeader();
  }
});

// node_modules/adm-zip/methods/deflater.js
var require_deflater = __commonJS({
  "node_modules/adm-zip/methods/deflater.js"(exports, module2) {
    module2.exports = function(inbuf) {
      var zlib = require("zlib");
      var opts = { chunkSize: (parseInt(inbuf.length / 1024) + 1) * 1024 };
      return {
        deflate: function() {
          return zlib.deflateRawSync(inbuf, opts);
        },
        deflateAsync: function(callback) {
          var tmp = zlib.createDeflateRaw(opts), parts = [], total = 0;
          tmp.on("data", function(data) {
            parts.push(data);
            total += data.length;
          });
          tmp.on("end", function() {
            var buf = Buffer.alloc(total), written = 0;
            buf.fill(0);
            for (var i = 0; i < parts.length; i++) {
              var part = parts[i];
              part.copy(buf, written);
              written += part.length;
            }
            callback && callback(buf);
          });
          tmp.end(inbuf);
        }
      };
    };
  }
});

// node_modules/adm-zip/methods/inflater.js
var require_inflater = __commonJS({
  "node_modules/adm-zip/methods/inflater.js"(exports, module2) {
    var version = +(process?.versions?.node ?? "").split(".")[0] || 0;
    module2.exports = function(inbuf, expectedLength) {
      var zlib = require("zlib");
      const option = version >= 15 && expectedLength > 0 ? { maxOutputLength: expectedLength } : {};
      return {
        inflate: function() {
          return zlib.inflateRawSync(inbuf, option);
        },
        inflateAsync: function(callback) {
          var tmp = zlib.createInflateRaw(option), parts = [], total = 0;
          tmp.on("data", function(data) {
            parts.push(data);
            total += data.length;
          });
          tmp.on("end", function() {
            var buf = Buffer.alloc(total), written = 0;
            buf.fill(0);
            for (var i = 0; i < parts.length; i++) {
              var part = parts[i];
              part.copy(buf, written);
              written += part.length;
            }
            callback && callback(buf);
          });
          tmp.end(inbuf);
        }
      };
    };
  }
});

// node_modules/adm-zip/methods/zipcrypto.js
var require_zipcrypto = __commonJS({
  "node_modules/adm-zip/methods/zipcrypto.js"(exports, module2) {
    "use strict";
    var { randomFillSync } = require("crypto");
    var Errors = require_errors();
    var crctable = new Uint32Array(256).map((t, crc) => {
      for (let j = 0; j < 8; j++) {
        if (0 !== (crc & 1)) {
          crc = crc >>> 1 ^ 3988292384;
        } else {
          crc >>>= 1;
        }
      }
      return crc >>> 0;
    });
    var uMul = (a, b) => Math.imul(a, b) >>> 0;
    var crc32update = (pCrc32, bval) => {
      return crctable[(pCrc32 ^ bval) & 255] ^ pCrc32 >>> 8;
    };
    var genSalt = () => {
      if ("function" === typeof randomFillSync) {
        return randomFillSync(Buffer.alloc(12));
      } else {
        return genSalt.node();
      }
    };
    genSalt.node = () => {
      const salt = Buffer.alloc(12);
      const len = salt.length;
      for (let i = 0; i < len; i++) salt[i] = Math.random() * 256 & 255;
      return salt;
    };
    var config = {
      genSalt
    };
    function Initkeys(pw) {
      const pass = Buffer.isBuffer(pw) ? pw : Buffer.from(pw);
      this.keys = new Uint32Array([305419896, 591751049, 878082192]);
      for (let i = 0; i < pass.length; i++) {
        this.updateKeys(pass[i]);
      }
    }
    Initkeys.prototype.updateKeys = function(byteValue) {
      const keys = this.keys;
      keys[0] = crc32update(keys[0], byteValue);
      keys[1] += keys[0] & 255;
      keys[1] = uMul(keys[1], 134775813) + 1;
      keys[2] = crc32update(keys[2], keys[1] >>> 24);
      return byteValue;
    };
    Initkeys.prototype.next = function() {
      const k = (this.keys[2] | 2) >>> 0;
      return uMul(k, k ^ 1) >> 8 & 255;
    };
    function make_decrypter(pwd) {
      const keys = new Initkeys(pwd);
      return function(data) {
        const result = Buffer.alloc(data.length);
        let pos = 0;
        for (let c of data) {
          result[pos++] = keys.updateKeys(c ^ keys.next());
        }
        return result;
      };
    }
    function make_encrypter(pwd) {
      const keys = new Initkeys(pwd);
      return function(data, result, pos = 0) {
        if (!result) result = Buffer.alloc(data.length);
        for (let c of data) {
          const k = keys.next();
          result[pos++] = c ^ k;
          keys.updateKeys(c);
        }
        return result;
      };
    }
    function decrypt(data, header, pwd) {
      if (!data || !Buffer.isBuffer(data) || data.length < 12) {
        return Buffer.alloc(0);
      }
      const decrypter = make_decrypter(pwd);
      const salt = decrypter(data.slice(0, 12));
      const verifyByte = (header.flags & 8) === 8 ? header.timeHighByte : header.crc >>> 24;
      if (salt[11] !== verifyByte) {
        throw Errors.WRONG_PASSWORD();
      }
      return decrypter(data.slice(12));
    }
    function _salter(data) {
      if (Buffer.isBuffer(data) && data.length >= 12) {
        config.genSalt = function() {
          return data.slice(0, 12);
        };
      } else if (data === "node") {
        config.genSalt = genSalt.node;
      } else {
        config.genSalt = genSalt;
      }
    }
    function encrypt(data, header, pwd, oldlike = false) {
      if (data == null) data = Buffer.alloc(0);
      if (!Buffer.isBuffer(data)) data = Buffer.from(data.toString());
      const encrypter = make_encrypter(pwd);
      const salt = config.genSalt();
      salt[11] = header.crc >>> 24 & 255;
      if (oldlike) salt[10] = header.crc >>> 16 & 255;
      const result = Buffer.alloc(data.length + 12);
      encrypter(salt, result);
      return encrypter(data, result, 12);
    }
    module2.exports = { decrypt, encrypt, _salter };
  }
});

// node_modules/adm-zip/methods/index.js
var require_methods = __commonJS({
  "node_modules/adm-zip/methods/index.js"(exports) {
    exports.Deflater = require_deflater();
    exports.Inflater = require_inflater();
    exports.ZipCrypto = require_zipcrypto();
  }
});

// node_modules/adm-zip/zipEntry.js
var require_zipEntry = __commonJS({
  "node_modules/adm-zip/zipEntry.js"(exports, module2) {
    var Utils = require_util();
    var Headers = require_headers();
    var Constants = Utils.Constants;
    var Methods = require_methods();
    module2.exports = function(options, input) {
      var _centralHeader = new Headers.EntryHeader(), _entryName = Buffer.alloc(0), _comment = Buffer.alloc(0), _isDirectory = false, uncompressedData = null, _extra = Buffer.alloc(0), _extralocal = Buffer.alloc(0), _efs = true;
      const opts = options;
      const decoder = typeof opts.decoder === "object" ? opts.decoder : Utils.decoder;
      _efs = decoder.hasOwnProperty("efs") ? decoder.efs : false;
      function getCompressedDataFromZip() {
        if (!input || !(input instanceof Uint8Array)) {
          return Buffer.alloc(0);
        }
        _extralocal = _centralHeader.loadLocalHeaderFromBinary(input);
        return input.slice(_centralHeader.realDataOffset, _centralHeader.realDataOffset + _centralHeader.compressedSize);
      }
      function crc32OK(data) {
        if (!_centralHeader.flags_desc && !_centralHeader.localHeader.flags_desc) {
          if (Utils.crc32(data) !== _centralHeader.localHeader.crc) {
            return false;
          }
        } else {
          const descriptor = {};
          const dataEndOffset = _centralHeader.realDataOffset + _centralHeader.compressedSize;
          if (input.readUInt32LE(dataEndOffset) == Constants.LOCSIG || input.readUInt32LE(dataEndOffset) == Constants.CENSIG) {
            throw Utils.Errors.DESCRIPTOR_NOT_EXIST();
          }
          if (input.readUInt32LE(dataEndOffset) == Constants.EXTSIG) {
            descriptor.crc = input.readUInt32LE(dataEndOffset + Constants.EXTCRC);
            descriptor.compressedSize = input.readUInt32LE(dataEndOffset + Constants.EXTSIZ);
            descriptor.size = input.readUInt32LE(dataEndOffset + Constants.EXTLEN);
          } else if (input.readUInt16LE(dataEndOffset + 12) === 19280) {
            descriptor.crc = input.readUInt32LE(dataEndOffset + Constants.EXTCRC - 4);
            descriptor.compressedSize = input.readUInt32LE(dataEndOffset + Constants.EXTSIZ - 4);
            descriptor.size = input.readUInt32LE(dataEndOffset + Constants.EXTLEN - 4);
          } else {
            throw Utils.Errors.DESCRIPTOR_UNKNOWN();
          }
          if (descriptor.compressedSize !== _centralHeader.compressedSize || descriptor.size !== _centralHeader.size || descriptor.crc !== _centralHeader.crc) {
            throw Utils.Errors.DESCRIPTOR_FAULTY();
          }
          if (Utils.crc32(data) !== descriptor.crc) {
            return false;
          }
        }
        return true;
      }
      function decompress(async, callback, pass) {
        if (typeof callback === "undefined" && typeof async === "string") {
          pass = async;
          async = void 0;
        }
        if (_isDirectory) {
          if (async && callback) {
            callback(Buffer.alloc(0), Utils.Errors.DIRECTORY_CONTENT_ERROR());
          }
          return Buffer.alloc(0);
        }
        var compressedData = getCompressedDataFromZip();
        if (compressedData.length === 0) {
          if (async && callback) callback(compressedData);
          return compressedData;
        }
        if (_centralHeader.encrypted) {
          if ("string" !== typeof pass && !Buffer.isBuffer(pass)) {
            throw Utils.Errors.INVALID_PASS_PARAM();
          }
          compressedData = Methods.ZipCrypto.decrypt(compressedData, _centralHeader, pass);
        }
        var data = Buffer.alloc(_centralHeader.size);
        switch (_centralHeader.method) {
          case Utils.Constants.STORED:
            compressedData.copy(data);
            if (!crc32OK(data)) {
              if (async && callback) callback(data, Utils.Errors.BAD_CRC());
              throw Utils.Errors.BAD_CRC();
            } else {
              if (async && callback) callback(data);
              return data;
            }
          case Utils.Constants.DEFLATED:
            var inflater = new Methods.Inflater(compressedData, _centralHeader.size);
            if (!async) {
              const result = inflater.inflate(data);
              result.copy(data, 0);
              if (!crc32OK(data)) {
                throw Utils.Errors.BAD_CRC(`"${decoder.decode(_entryName)}"`);
              }
              return data;
            } else {
              inflater.inflateAsync(function(result) {
                result.copy(result, 0);
                if (callback) {
                  if (!crc32OK(result)) {
                    callback(result, Utils.Errors.BAD_CRC());
                  } else {
                    callback(result);
                  }
                }
              });
            }
            break;
          default:
            if (async && callback) callback(Buffer.alloc(0), Utils.Errors.UNKNOWN_METHOD());
            throw Utils.Errors.UNKNOWN_METHOD();
        }
      }
      function compress(async, callback) {
        if ((!uncompressedData || !uncompressedData.length) && Buffer.isBuffer(input)) {
          if (async && callback) callback(getCompressedDataFromZip());
          return getCompressedDataFromZip();
        }
        if (uncompressedData.length && !_isDirectory) {
          var compressedData;
          switch (_centralHeader.method) {
            case Utils.Constants.STORED:
              _centralHeader.compressedSize = _centralHeader.size;
              compressedData = Buffer.alloc(uncompressedData.length);
              uncompressedData.copy(compressedData);
              if (async && callback) callback(compressedData);
              return compressedData;
            default:
            case Utils.Constants.DEFLATED:
              var deflater = new Methods.Deflater(uncompressedData);
              if (!async) {
                var deflated = deflater.deflate();
                _centralHeader.compressedSize = deflated.length;
                return deflated;
              } else {
                deflater.deflateAsync(function(data) {
                  compressedData = Buffer.alloc(data.length);
                  _centralHeader.compressedSize = data.length;
                  data.copy(compressedData);
                  callback && callback(compressedData);
                });
              }
              deflater = null;
              break;
          }
        } else if (async && callback) {
          callback(Buffer.alloc(0));
        } else {
          return Buffer.alloc(0);
        }
      }
      function readUInt64LE(buffer, offset) {
        return Utils.readBigUInt64LE(buffer, offset);
      }
      function parseExtra(data) {
        try {
          var offset = 0;
          var signature, size, part;
          while (offset + 4 < data.length) {
            signature = data.readUInt16LE(offset);
            offset += 2;
            size = data.readUInt16LE(offset);
            offset += 2;
            part = data.slice(offset, offset + size);
            offset += size;
            if (Constants.ID_ZIP64 === signature) {
              parseZip64ExtendedInformation(part);
            }
          }
        } catch (error) {
          throw Utils.Errors.EXTRA_FIELD_PARSE_ERROR();
        }
      }
      function parseZip64ExtendedInformation(data) {
        var size, compressedSize, offset, diskNumStart;
        if (data.length >= Constants.EF_ZIP64_SCOMP) {
          size = readUInt64LE(data, Constants.EF_ZIP64_SUNCOMP);
          if (_centralHeader.size === Constants.EF_ZIP64_OR_32) {
            _centralHeader.size = size;
          }
        }
        if (data.length >= Constants.EF_ZIP64_RHO) {
          compressedSize = readUInt64LE(data, Constants.EF_ZIP64_SCOMP);
          if (_centralHeader.compressedSize === Constants.EF_ZIP64_OR_32) {
            _centralHeader.compressedSize = compressedSize;
          }
        }
        if (data.length >= Constants.EF_ZIP64_DSN) {
          offset = readUInt64LE(data, Constants.EF_ZIP64_RHO);
          if (_centralHeader.offset === Constants.EF_ZIP64_OR_32) {
            _centralHeader.offset = offset;
          }
        }
        if (data.length >= Constants.EF_ZIP64_DSN + 4) {
          diskNumStart = data.readUInt32LE(Constants.EF_ZIP64_DSN);
          if (_centralHeader.diskNumStart === Constants.EF_ZIP64_OR_16) {
            _centralHeader.diskNumStart = diskNumStart;
          }
        }
      }
      return {
        get entryName() {
          return decoder.decode(_entryName);
        },
        get rawEntryName() {
          return _entryName;
        },
        set entryName(val) {
          _entryName = Utils.toBuffer(val, decoder.encode);
          var lastChar = _entryName[_entryName.length - 1];
          _isDirectory = lastChar === 47 || lastChar === 92;
          _centralHeader.fileNameLength = _entryName.length;
        },
        get efs() {
          if (typeof _efs === "function") {
            return _efs(this.entryName);
          } else {
            return _efs;
          }
        },
        get extra() {
          return _extra;
        },
        set extra(val) {
          _extra = val;
          _centralHeader.extraLength = val.length;
          parseExtra(val);
        },
        get comment() {
          return decoder.decode(_comment);
        },
        set comment(val) {
          _comment = Utils.toBuffer(val, decoder.encode);
          _centralHeader.commentLength = _comment.length;
          if (_comment.length > 65535) throw Utils.Errors.COMMENT_TOO_LONG();
        },
        get name() {
          var n = decoder.decode(_entryName);
          return _isDirectory ? n.substr(n.length - 1).split("/").pop() : n.split("/").pop();
        },
        get isDirectory() {
          return _isDirectory;
        },
        getCompressedData: function() {
          return compress(false, null);
        },
        getCompressedDataAsync: function(callback) {
          compress(true, callback);
        },
        setData: function(value) {
          uncompressedData = Utils.toBuffer(value, Utils.decoder.encode);
          if (!_isDirectory && uncompressedData.length) {
            _centralHeader.size = uncompressedData.length;
            _centralHeader.method = Utils.Constants.DEFLATED;
            _centralHeader.crc = Utils.crc32(value);
            _centralHeader.changed = true;
          } else {
            _centralHeader.method = Utils.Constants.STORED;
          }
        },
        getData: function(pass) {
          if (_centralHeader.changed) {
            return uncompressedData;
          } else {
            return decompress(false, null, pass);
          }
        },
        getDataAsync: function(callback, pass) {
          if (_centralHeader.changed) {
            callback(uncompressedData);
          } else {
            decompress(true, callback, pass);
          }
        },
        set attr(attr) {
          _centralHeader.attr = attr;
        },
        get attr() {
          return _centralHeader.attr;
        },
        set header(data) {
          _centralHeader.loadFromBinary(data);
        },
        get header() {
          return _centralHeader;
        },
        packCentralHeader: function() {
          _centralHeader.flags_efs = this.efs;
          _centralHeader.extraLength = _extra.length;
          var header = _centralHeader.centralHeaderToBinary();
          var addpos = Utils.Constants.CENHDR;
          _entryName.copy(header, addpos);
          addpos += _entryName.length;
          _extra.copy(header, addpos);
          addpos += _centralHeader.extraLength;
          _comment.copy(header, addpos);
          return header;
        },
        packLocalHeader: function() {
          let addpos = 0;
          _centralHeader.flags_efs = this.efs;
          _centralHeader.extraLocalLength = _extralocal.length;
          const localHeaderBuf = _centralHeader.localHeaderToBinary();
          const localHeader = Buffer.alloc(localHeaderBuf.length + _entryName.length + _centralHeader.extraLocalLength);
          localHeaderBuf.copy(localHeader, addpos);
          addpos += localHeaderBuf.length;
          _entryName.copy(localHeader, addpos);
          addpos += _entryName.length;
          _extralocal.copy(localHeader, addpos);
          addpos += _extralocal.length;
          return localHeader;
        },
        toJSON: function() {
          const bytes = function(nr) {
            return "<" + (nr && nr.length + " bytes buffer" || "null") + ">";
          };
          return {
            entryName: this.entryName,
            name: this.name,
            comment: this.comment,
            isDirectory: this.isDirectory,
            header: _centralHeader.toJSON(),
            compressedData: bytes(input),
            data: bytes(uncompressedData)
          };
        },
        toString: function() {
          return JSON.stringify(this.toJSON(), null, "	");
        }
      };
    };
  }
});

// node_modules/adm-zip/zipFile.js
var require_zipFile = __commonJS({
  "node_modules/adm-zip/zipFile.js"(exports, module2) {
    var ZipEntry = require_zipEntry();
    var Headers = require_headers();
    var Utils = require_util();
    module2.exports = function(inBuffer, options) {
      var entryList = [], entryTable = {}, _comment = Buffer.alloc(0), mainHeader = new Headers.MainHeader(), loadedEntries = false;
      var password = null;
      const temporary = /* @__PURE__ */ new Set();
      const opts = options;
      const { noSort, decoder } = opts;
      if (inBuffer) {
        readMainHeader(opts.readEntries);
      } else {
        loadedEntries = true;
      }
      function makeTemporaryFolders() {
        const foldersList = /* @__PURE__ */ new Set();
        for (const elem of Object.keys(entryTable)) {
          const elements = elem.split("/");
          elements.pop();
          if (!elements.length) continue;
          for (let i = 0; i < elements.length; i++) {
            const sub = elements.slice(0, i + 1).join("/") + "/";
            foldersList.add(sub);
          }
        }
        for (const elem of foldersList) {
          if (!(elem in entryTable)) {
            const tempfolder = new ZipEntry(opts);
            tempfolder.entryName = elem;
            tempfolder.attr = 16;
            tempfolder.temporary = true;
            entryList.push(tempfolder);
            entryTable[tempfolder.entryName] = tempfolder;
            temporary.add(tempfolder);
          }
        }
      }
      function readEntries() {
        loadedEntries = true;
        entryTable = {};
        if (mainHeader.diskEntries > (inBuffer.length - mainHeader.offset) / Utils.Constants.CENHDR) {
          throw Utils.Errors.DISK_ENTRY_TOO_LARGE();
        }
        entryList = new Array(mainHeader.diskEntries);
        var index = mainHeader.offset;
        for (var i = 0; i < entryList.length; i++) {
          var tmp = index, entry = new ZipEntry(opts, inBuffer);
          entry.header = inBuffer.slice(tmp, tmp += Utils.Constants.CENHDR);
          entry.entryName = inBuffer.slice(tmp, tmp += entry.header.fileNameLength);
          if (entry.header.extraLength) {
            entry.extra = inBuffer.slice(tmp, tmp += entry.header.extraLength);
          }
          if (entry.header.commentLength) entry.comment = inBuffer.slice(tmp, tmp + entry.header.commentLength);
          index += entry.header.centralHeaderSize;
          entryList[i] = entry;
          entryTable[entry.entryName] = entry;
        }
        temporary.clear();
        makeTemporaryFolders();
      }
      function readMainHeader(readNow) {
        var i = inBuffer.length - Utils.Constants.ENDHDR, max = Math.max(0, i - 65535), n = max, endStart = inBuffer.length, endOffset = -1, commentEnd = 0;
        const trailingSpace = typeof opts.trailingSpace === "boolean" ? opts.trailingSpace : false;
        if (trailingSpace) max = 0;
        for (i; i >= n; i--) {
          if (inBuffer[i] !== 80) continue;
          if (inBuffer.readUInt32LE(i) === Utils.Constants.ENDSIG) {
            endOffset = i;
            commentEnd = i;
            endStart = i + Utils.Constants.ENDHDR;
            n = i - Utils.Constants.END64HDR;
            continue;
          }
          if (inBuffer.readUInt32LE(i) === Utils.Constants.END64SIG) {
            n = max;
            continue;
          }
          if (inBuffer.readUInt32LE(i) === Utils.Constants.ZIP64SIG) {
            endOffset = i;
            endStart = i + Utils.readBigUInt64LE(inBuffer, i + Utils.Constants.ZIP64SIZE) + Utils.Constants.ZIP64LEAD;
            break;
          }
        }
        if (endOffset == -1) throw Utils.Errors.INVALID_FORMAT();
        mainHeader.loadFromBinary(inBuffer.slice(endOffset, endStart));
        if (mainHeader.commentLength) {
          _comment = inBuffer.slice(commentEnd + Utils.Constants.ENDHDR);
        }
        if (readNow) readEntries();
      }
      function sortEntries() {
        if (entryList.length > 1 && !noSort) {
          entryList.sort((a, b) => a.entryName.toLowerCase().localeCompare(b.entryName.toLowerCase()));
        }
      }
      return {
        /**
         * Returns an array of ZipEntry objects existent in the current opened archive
         * @return Array
         */
        get entries() {
          if (!loadedEntries) {
            readEntries();
          }
          return entryList.filter((e) => !temporary.has(e));
        },
        /**
         * Archive comment
         * @return {String}
         */
        get comment() {
          return decoder.decode(_comment);
        },
        set comment(val) {
          _comment = Utils.toBuffer(val, decoder.encode);
          mainHeader.commentLength = _comment.length;
        },
        getEntryCount: function() {
          if (!loadedEntries) {
            return mainHeader.diskEntries;
          }
          return entryList.length;
        },
        forEach: function(callback) {
          this.entries.forEach(callback);
        },
        /**
         * Returns a reference to the entry with the given name or null if entry is inexistent
         *
         * @param entryName
         * @return ZipEntry
         */
        getEntry: function(entryName) {
          if (!loadedEntries) {
            readEntries();
          }
          return entryTable[entryName] || null;
        },
        /**
         * Adds the given entry to the entry list
         *
         * @param entry
         */
        setEntry: function(entry) {
          if (!loadedEntries) {
            readEntries();
          }
          entryList.push(entry);
          entryTable[entry.entryName] = entry;
          mainHeader.totalEntries = entryList.length;
        },
        /**
         * Removes the file with the given name from the entry list.
         *
         * If the entry is a directory, then all nested files and directories will be removed
         * @param entryName
         * @returns {void}
         */
        deleteFile: function(entryName, withsubfolders = true) {
          if (!loadedEntries) {
            readEntries();
          }
          const entry = entryTable[entryName];
          const list = this.getEntryChildren(entry, withsubfolders).map((child) => child.entryName);
          list.forEach(this.deleteEntry);
        },
        /**
         * Removes the entry with the given name from the entry list.
         *
         * @param {string} entryName
         * @returns {void}
         */
        deleteEntry: function(entryName) {
          if (!loadedEntries) {
            readEntries();
          }
          const entry = entryTable[entryName];
          const index = entryList.indexOf(entry);
          if (index >= 0) {
            entryList.splice(index, 1);
            delete entryTable[entryName];
            mainHeader.totalEntries = entryList.length;
          }
        },
        /**
         *  Iterates and returns all nested files and directories of the given entry
         *
         * @param entry
         * @return Array
         */
        getEntryChildren: function(entry, subfolders = true) {
          if (!loadedEntries) {
            readEntries();
          }
          if (typeof entry === "object") {
            if (entry.isDirectory && subfolders) {
              const list = [];
              const name = entry.entryName;
              for (const zipEntry of entryList) {
                if (zipEntry.entryName.startsWith(name)) {
                  list.push(zipEntry);
                }
              }
              return list;
            } else {
              return [entry];
            }
          }
          return [];
        },
        /**
         *  How many child elements entry has
         *
         * @param {ZipEntry} entry
         * @return {integer}
         */
        getChildCount: function(entry) {
          if (entry && entry.isDirectory) {
            const list = this.getEntryChildren(entry);
            return list.includes(entry) ? list.length - 1 : list.length;
          }
          return 0;
        },
        /**
         * Returns the zip file
         *
         * @return Buffer
         */
        compressToBuffer: function() {
          if (!loadedEntries) {
            readEntries();
          }
          sortEntries();
          const dataBlock = [];
          const headerBlocks = [];
          let totalSize = 0;
          let dindex = 0;
          mainHeader.size = 0;
          mainHeader.offset = 0;
          let totalEntries = 0;
          for (const entry of this.entries) {
            const compressedData = entry.getCompressedData();
            entry.header.offset = dindex;
            const localHeader = entry.packLocalHeader();
            const dataLength = localHeader.length + compressedData.length;
            dindex += dataLength;
            dataBlock.push(localHeader);
            dataBlock.push(compressedData);
            const centralHeader = entry.packCentralHeader();
            headerBlocks.push(centralHeader);
            mainHeader.size += centralHeader.length;
            totalSize += dataLength + centralHeader.length;
            totalEntries++;
          }
          totalSize += mainHeader.mainHeaderSize;
          mainHeader.offset = dindex;
          mainHeader.totalEntries = totalEntries;
          dindex = 0;
          const outBuffer = Buffer.alloc(totalSize);
          for (const content of dataBlock) {
            content.copy(outBuffer, dindex);
            dindex += content.length;
          }
          for (const content of headerBlocks) {
            content.copy(outBuffer, dindex);
            dindex += content.length;
          }
          const mh = mainHeader.toBinary();
          if (_comment) {
            _comment.copy(mh, mh.length - _comment.length);
          }
          mh.copy(outBuffer, dindex);
          inBuffer = outBuffer;
          loadedEntries = false;
          return outBuffer;
        },
        toAsyncBuffer: function(onSuccess, onFail, onItemStart, onItemEnd) {
          try {
            if (!loadedEntries) {
              readEntries();
            }
            sortEntries();
            const dataBlock = [];
            const centralHeaders = [];
            let totalSize = 0;
            let dindex = 0;
            let totalEntries = 0;
            mainHeader.size = 0;
            mainHeader.offset = 0;
            const compress2Buffer = function(entryLists) {
              if (entryLists.length > 0) {
                const entry = entryLists.shift();
                const name = entry.entryName + entry.extra.toString();
                if (onItemStart) onItemStart(name);
                entry.getCompressedDataAsync(function(compressedData) {
                  if (onItemEnd) onItemEnd(name);
                  entry.header.offset = dindex;
                  const localHeader = entry.packLocalHeader();
                  const dataLength = localHeader.length + compressedData.length;
                  dindex += dataLength;
                  dataBlock.push(localHeader);
                  dataBlock.push(compressedData);
                  const centalHeader = entry.packCentralHeader();
                  centralHeaders.push(centalHeader);
                  mainHeader.size += centalHeader.length;
                  totalSize += dataLength + centalHeader.length;
                  totalEntries++;
                  compress2Buffer(entryLists);
                });
              } else {
                totalSize += mainHeader.mainHeaderSize;
                mainHeader.offset = dindex;
                mainHeader.totalEntries = totalEntries;
                dindex = 0;
                const outBuffer = Buffer.alloc(totalSize);
                dataBlock.forEach(function(content) {
                  content.copy(outBuffer, dindex);
                  dindex += content.length;
                });
                centralHeaders.forEach(function(content) {
                  content.copy(outBuffer, dindex);
                  dindex += content.length;
                });
                const mh = mainHeader.toBinary();
                if (_comment) {
                  _comment.copy(mh, mh.length - _comment.length);
                }
                mh.copy(outBuffer, dindex);
                inBuffer = outBuffer;
                loadedEntries = false;
                onSuccess(outBuffer);
              }
            };
            compress2Buffer(Array.from(this.entries));
          } catch (e) {
            onFail(e);
          }
        }
      };
    };
  }
});

// node_modules/adm-zip/adm-zip.js
var require_adm_zip = __commonJS({
  "node_modules/adm-zip/adm-zip.js"(exports, module2) {
    var Utils = require_util();
    var pth = require("path");
    var ZipEntry = require_zipEntry();
    var ZipFile = require_zipFile();
    var get_Bool = (...val) => Utils.findLast(val, (c) => typeof c === "boolean");
    var get_Str = (...val) => Utils.findLast(val, (c) => typeof c === "string");
    var get_Fun = (...val) => Utils.findLast(val, (c) => typeof c === "function");
    var defaultOptions = {
      // option "noSort" : if true it disables files sorting
      noSort: false,
      // read entries during load (initial loading may be slower)
      readEntries: false,
      // default method is none
      method: Utils.Constants.NONE,
      // file system
      fs: null
    };
    module2.exports = function(input, options) {
      let inBuffer = null;
      const opts = Object.assign(/* @__PURE__ */ Object.create(null), defaultOptions);
      if (input && "object" === typeof input) {
        if (!(input instanceof Uint8Array)) {
          Object.assign(opts, input);
          input = opts.input ? opts.input : void 0;
          if (opts.input) delete opts.input;
        }
        if (Buffer.isBuffer(input)) {
          inBuffer = input;
          opts.method = Utils.Constants.BUFFER;
          input = void 0;
        }
      }
      Object.assign(opts, options);
      const filetools = new Utils(opts);
      if (typeof opts.decoder !== "object" || typeof opts.decoder.encode !== "function" || typeof opts.decoder.decode !== "function") {
        opts.decoder = Utils.decoder;
      }
      if (input && "string" === typeof input) {
        if (filetools.fs.existsSync(input)) {
          opts.method = Utils.Constants.FILE;
          opts.filename = input;
          inBuffer = filetools.fs.readFileSync(input);
        } else {
          throw Utils.Errors.INVALID_FILENAME();
        }
      }
      const _zip = new ZipFile(inBuffer, opts);
      const { canonical, sanitize, zipnamefix } = Utils;
      function getEntry(entry) {
        if (entry && _zip) {
          var item;
          if (typeof entry === "string") item = _zip.getEntry(pth.posix.normalize(entry));
          if (typeof entry === "object" && typeof entry.entryName !== "undefined" && typeof entry.header !== "undefined") item = _zip.getEntry(entry.entryName);
          if (item) {
            return item;
          }
        }
        return null;
      }
      function fixPath(zipPath) {
        const { join: join5, normalize, sep: sep2 } = pth.posix;
        return join5(pth.isAbsolute(zipPath) ? "/" : ".", normalize(sep2 + zipPath.split("\\").join(sep2) + sep2));
      }
      function filenameFilter(filterfn) {
        if (filterfn instanceof RegExp) {
          return /* @__PURE__ */ (function(rx) {
            return function(filename) {
              return rx.test(filename);
            };
          })(filterfn);
        } else if ("function" !== typeof filterfn) {
          return () => true;
        }
        return filterfn;
      }
      const relativePath = (local, entry) => {
        let lastChar = entry.slice(-1);
        lastChar = lastChar === filetools.sep ? filetools.sep : "";
        return pth.relative(local, entry) + lastChar;
      };
      return {
        /**
         * Extracts the given entry from the archive and returns the content as a Buffer object
         * @param {ZipEntry|string} entry ZipEntry object or String with the full path of the entry
         * @param {Buffer|string} [pass] - password
         * @return Buffer or Null in case of error
         */
        readFile: function(entry, pass) {
          var item = getEntry(entry);
          return item && item.getData(pass) || null;
        },
        /**
         * Returns how many child elements has on entry (directories) on files it is always 0
         * @param {ZipEntry|string} entry ZipEntry object or String with the full path of the entry
         * @returns {integer}
         */
        childCount: function(entry) {
          const item = getEntry(entry);
          if (item) {
            return _zip.getChildCount(item);
          }
        },
        /**
         * Asynchronous readFile
         * @param {ZipEntry|string} entry ZipEntry object or String with the full path of the entry
         * @param {callback} callback
         *
         * @return Buffer or Null in case of error
         */
        readFileAsync: function(entry, callback) {
          var item = getEntry(entry);
          if (item) {
            item.getDataAsync(callback);
          } else {
            callback(null, "getEntry failed for:" + entry);
          }
        },
        /**
         * Extracts the given entry from the archive and returns the content as plain text in the given encoding
         * @param {ZipEntry|string} entry - ZipEntry object or String with the full path of the entry
         * @param {string} encoding - Optional. If no encoding is specified utf8 is used
         *
         * @return String
         */
        readAsText: function(entry, encoding) {
          var item = getEntry(entry);
          if (item) {
            var data = item.getData();
            if (data && data.length) {
              return data.toString(encoding || "utf8");
            }
          }
          return "";
        },
        /**
         * Asynchronous readAsText
         * @param {ZipEntry|string} entry ZipEntry object or String with the full path of the entry
         * @param {callback} callback
         * @param {string} [encoding] - Optional. If no encoding is specified utf8 is used
         *
         * @return String
         */
        readAsTextAsync: function(entry, callback, encoding) {
          var item = getEntry(entry);
          if (item) {
            item.getDataAsync(function(data, err) {
              if (err) {
                callback(data, err);
                return;
              }
              if (data && data.length) {
                callback(data.toString(encoding || "utf8"));
              } else {
                callback("");
              }
            });
          } else {
            callback("");
          }
        },
        /**
         * Remove the entry from the file or the entry and all it's nested directories and files if the given entry is a directory
         *
         * @param {ZipEntry|string} entry
         * @param {boolean} withsubfolders
         * @returns {void}
         */
        deleteFile: function(entry, withsubfolders = true) {
          var item = getEntry(entry);
          if (item) {
            _zip.deleteFile(item.entryName, withsubfolders);
          }
        },
        /**
         * Remove the entry from the file or directory without affecting any nested entries
         *
         * @param {ZipEntry|string} entry
         * @returns {void}
         */
        deleteEntry: function(entry) {
          var item = getEntry(entry);
          if (item) {
            _zip.deleteEntry(item.entryName);
          }
        },
        /**
         * Adds a comment to the zip. The zip must be rewritten after adding the comment.
         *
         * @param {string} comment
         */
        addZipComment: function(comment) {
          _zip.comment = comment;
        },
        /**
         * Returns the zip comment
         *
         * @return String
         */
        getZipComment: function() {
          return _zip.comment || "";
        },
        /**
         * Adds a comment to a specified zipEntry. The zip must be rewritten after adding the comment
         * The comment cannot exceed 65535 characters in length
         *
         * @param {ZipEntry} entry
         * @param {string} comment
         */
        addZipEntryComment: function(entry, comment) {
          var item = getEntry(entry);
          if (item) {
            item.comment = comment;
          }
        },
        /**
         * Returns the comment of the specified entry
         *
         * @param {ZipEntry} entry
         * @return String
         */
        getZipEntryComment: function(entry) {
          var item = getEntry(entry);
          if (item) {
            return item.comment || "";
          }
          return "";
        },
        /**
         * Updates the content of an existing entry inside the archive. The zip must be rewritten after updating the content
         *
         * @param {ZipEntry} entry
         * @param {Buffer} content
         */
        updateFile: function(entry, content) {
          var item = getEntry(entry);
          if (item) {
            item.setData(content);
          }
        },
        /**
         * Adds a file from the disk to the archive
         *
         * @param {string} localPath File to add to zip
         * @param {string} [zipPath] Optional path inside the zip
         * @param {string} [zipName] Optional name for the file
         * @param {string} [comment] Optional file comment
         */
        addLocalFile: function(localPath, zipPath, zipName, comment) {
          if (filetools.fs.existsSync(localPath)) {
            zipPath = zipPath ? fixPath(zipPath) : "";
            const p = pth.win32.basename(pth.win32.normalize(localPath));
            zipPath += zipName ? zipName : p;
            const _attr = filetools.fs.statSync(localPath);
            const data = _attr.isFile() ? filetools.fs.readFileSync(localPath) : Buffer.alloc(0);
            if (_attr.isDirectory()) zipPath += filetools.sep;
            this.addFile(zipPath, data, comment, _attr);
          } else {
            throw Utils.Errors.FILE_NOT_FOUND(localPath);
          }
        },
        /**
         * Callback for showing if everything was done.
         *
         * @callback doneCallback
         * @param {Error} err - Error object
         * @param {boolean} done - was request fully completed
         */
        /**
         * Adds a file from the disk to the archive
         *
         * @param {(object|string)} options - options object, if it is string it us used as localPath.
         * @param {string} options.localPath - Local path to the file.
         * @param {string} [options.comment] - Optional file comment.
         * @param {string} [options.zipPath] - Optional path inside the zip
         * @param {string} [options.zipName] - Optional name for the file
         * @param {doneCallback} callback - The callback that handles the response.
         */
        addLocalFileAsync: function(options2, callback) {
          options2 = typeof options2 === "object" ? options2 : { localPath: options2 };
          const localPath = pth.resolve(options2.localPath);
          const { comment } = options2;
          let { zipPath, zipName } = options2;
          const self = this;
          filetools.fs.stat(localPath, function(err, stats) {
            if (err) return callback(err, false);
            zipPath = zipPath ? fixPath(zipPath) : "";
            const p = pth.win32.basename(pth.win32.normalize(localPath));
            zipPath += zipName ? zipName : p;
            if (stats.isFile()) {
              filetools.fs.readFile(localPath, function(err2, data) {
                if (err2) return callback(err2, false);
                self.addFile(zipPath, data, comment, stats);
                return setImmediate(callback, void 0, true);
              });
            } else if (stats.isDirectory()) {
              zipPath += filetools.sep;
              self.addFile(zipPath, Buffer.alloc(0), comment, stats);
              return setImmediate(callback, void 0, true);
            }
          });
        },
        /**
         * Adds a local directory and all its nested files and directories to the archive
         *
         * @param {string} localPath - local path to the folder
         * @param {string} [zipPath] - optional path inside zip
         * @param {(RegExp|function)} [filter] - optional RegExp or Function if files match will be included.
         */
        addLocalFolder: function(localPath, zipPath, filter) {
          filter = filenameFilter(filter);
          zipPath = zipPath ? fixPath(zipPath) : "";
          localPath = pth.normalize(localPath);
          if (filetools.fs.existsSync(localPath)) {
            const items = filetools.findFiles(localPath);
            const self = this;
            if (items.length) {
              for (const filepath of items) {
                const p = pth.join(zipPath, relativePath(localPath, filepath));
                if (filter(p)) {
                  self.addLocalFile(filepath, pth.dirname(p));
                }
              }
            }
          } else {
            throw Utils.Errors.FILE_NOT_FOUND(localPath);
          }
        },
        /**
         * Asynchronous addLocalFolder
         * @param {string} localPath
         * @param {callback} callback
         * @param {string} [zipPath] optional path inside zip
         * @param {RegExp|function} [filter] optional RegExp or Function if files match will
         *               be included.
         */
        addLocalFolderAsync: function(localPath, callback, zipPath, filter) {
          filter = filenameFilter(filter);
          zipPath = zipPath ? fixPath(zipPath) : "";
          localPath = pth.normalize(localPath);
          var self = this;
          filetools.fs.open(localPath, "r", function(err) {
            if (err && err.code === "ENOENT") {
              callback(void 0, Utils.Errors.FILE_NOT_FOUND(localPath));
            } else if (err) {
              callback(void 0, err);
            } else {
              var items = filetools.findFiles(localPath);
              var i = -1;
              var next = function() {
                i += 1;
                if (i < items.length) {
                  var filepath = items[i];
                  var p = relativePath(localPath, filepath).split("\\").join("/");
                  p = p.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E]/g, "");
                  if (filter(p)) {
                    filetools.fs.stat(filepath, function(er0, stats) {
                      if (er0) callback(void 0, er0);
                      if (stats.isFile()) {
                        filetools.fs.readFile(filepath, function(er1, data) {
                          if (er1) {
                            callback(void 0, er1);
                          } else {
                            self.addFile(zipPath + p, data, "", stats);
                            next();
                          }
                        });
                      } else {
                        self.addFile(zipPath + p + "/", Buffer.alloc(0), "", stats);
                        next();
                      }
                    });
                  } else {
                    process.nextTick(() => {
                      next();
                    });
                  }
                } else {
                  callback(true, void 0);
                }
              };
              next();
            }
          });
        },
        /**
         * Adds a local directory and all its nested files and directories to the archive
         *
         * @param {object | string} options - options object, if it is string it us used as localPath.
         * @param {string} options.localPath - Local path to the folder.
         * @param {string} [options.zipPath] - optional path inside zip.
         * @param {RegExp|function} [options.filter] - optional RegExp or Function if files match will be included.
         * @param {function|string} [options.namefix] - optional function to help fix filename
         * @param {doneCallback} callback - The callback that handles the response.
         *
         */
        addLocalFolderAsync2: function(options2, callback) {
          const self = this;
          options2 = typeof options2 === "object" ? options2 : { localPath: options2 };
          const localPath = pth.resolve(fixPath(options2.localPath));
          let { zipPath, filter, namefix } = options2;
          if (filter instanceof RegExp) {
            filter = /* @__PURE__ */ (function(rx) {
              return function(filename) {
                return rx.test(filename);
              };
            })(filter);
          } else if ("function" !== typeof filter) {
            filter = function() {
              return true;
            };
          }
          zipPath = zipPath ? fixPath(zipPath) : "";
          if (namefix === "latin1") {
            namefix = (str) => str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E]/g, "");
          }
          if (typeof namefix !== "function") namefix = (str) => str;
          const relPathFix = (entry) => pth.join(zipPath, namefix(relativePath(localPath, entry)));
          const fileNameFix = (entry) => pth.win32.basename(pth.win32.normalize(namefix(entry)));
          filetools.fs.open(localPath, "r", function(err) {
            if (err && err.code === "ENOENT") {
              callback(void 0, Utils.Errors.FILE_NOT_FOUND(localPath));
            } else if (err) {
              callback(void 0, err);
            } else {
              filetools.findFilesAsync(localPath, function(err2, fileEntries) {
                if (err2) return callback(err2);
                fileEntries = fileEntries.filter((dir) => filter(relPathFix(dir)));
                if (!fileEntries.length) callback(void 0, false);
                setImmediate(
                  fileEntries.reverse().reduce(function(next, entry) {
                    return function(err3, done) {
                      if (err3 || done === false) return setImmediate(next, err3, false);
                      self.addLocalFileAsync(
                        {
                          localPath: entry,
                          zipPath: pth.dirname(relPathFix(entry)),
                          zipName: fileNameFix(entry)
                        },
                        next
                      );
                    };
                  }, callback)
                );
              });
            }
          });
        },
        /**
         * Adds a local directory and all its nested files and directories to the archive
         *
         * @param {string} localPath - path where files will be extracted
         * @param {object} props - optional properties
         * @param {string} [props.zipPath] - optional path inside zip
         * @param {RegExp|function} [props.filter] - optional RegExp or Function if files match will be included.
         * @param {function|string} [props.namefix] - optional function to help fix filename
         */
        addLocalFolderPromise: function(localPath, props) {
          return new Promise((resolve4, reject) => {
            this.addLocalFolderAsync2(Object.assign({ localPath }, props), (err, done) => {
              if (err) reject(err);
              if (done) resolve4(this);
            });
          });
        },
        /**
         * Allows you to create a entry (file or directory) in the zip file.
         * If you want to create a directory the entryName must end in / and a null buffer should be provided.
         * Comment and attributes are optional
         *
         * @param {string} entryName
         * @param {Buffer | string} content - file content as buffer or utf8 coded string
         * @param {string} [comment] - file comment
         * @param {number | object} [attr] - number as unix file permissions, object as filesystem Stats object
         */
        addFile: function(entryName, content, comment, attr) {
          entryName = zipnamefix(entryName);
          let entry = getEntry(entryName);
          const update = entry != null;
          if (!update) {
            entry = new ZipEntry(opts);
            entry.entryName = entryName;
          }
          entry.comment = comment || "";
          const isStat = "object" === typeof attr && attr instanceof filetools.fs.Stats;
          if (isStat) {
            entry.header.time = attr.mtime;
          }
          var fileattr = entry.isDirectory ? 16 : 0;
          let unix = entry.isDirectory ? 16384 : 32768;
          if (isStat) {
            unix |= 4095 & attr.mode;
          } else if ("number" === typeof attr) {
            unix |= 4095 & attr;
          } else {
            unix |= entry.isDirectory ? 493 : 420;
          }
          fileattr = (fileattr | unix << 16) >>> 0;
          entry.attr = fileattr;
          entry.setData(content);
          if (!update) _zip.setEntry(entry);
          return entry;
        },
        /**
         * Returns an array of ZipEntry objects representing the files and folders inside the archive
         *
         * @param {string} [password]
         * @returns Array
         */
        getEntries: function(password) {
          _zip.password = password;
          return _zip ? _zip.entries : [];
        },
        /**
         * Returns a ZipEntry object representing the file or folder specified by ``name``.
         *
         * @param {string} name
         * @return ZipEntry
         */
        getEntry: function(name) {
          return getEntry(name);
        },
        getEntryCount: function() {
          return _zip.getEntryCount();
        },
        forEach: function(callback) {
          return _zip.forEach(callback);
        },
        /**
         * Extracts the given entry to the given targetPath
         * If the entry is a directory inside the archive, the entire directory and it's subdirectories will be extracted
         *
         * @param {string|ZipEntry} entry - ZipEntry object or String with the full path of the entry
         * @param {string} targetPath - Target folder where to write the file
         * @param {boolean} [maintainEntryPath=true] - If maintainEntryPath is true and the entry is inside a folder, the entry folder will be created in targetPath as well. Default is TRUE
         * @param {boolean} [overwrite=false] - If the file already exists at the target path, the file will be overwriten if this is true.
         * @param {boolean} [keepOriginalPermission=false] - The file will be set as the permission from the entry if this is true.
         * @param {string} [outFileName] - String If set will override the filename of the extracted file (Only works if the entry is a file)
         *
         * @return Boolean
         */
        extractEntryTo: function(entry, targetPath, maintainEntryPath, overwrite, keepOriginalPermission, outFileName) {
          overwrite = get_Bool(false, overwrite);
          keepOriginalPermission = get_Bool(false, keepOriginalPermission);
          maintainEntryPath = get_Bool(true, maintainEntryPath);
          outFileName = get_Str(keepOriginalPermission, outFileName);
          var item = getEntry(entry);
          if (!item) {
            throw Utils.Errors.NO_ENTRY();
          }
          var entryName = canonical(item.entryName);
          var target = sanitize(targetPath, outFileName && !item.isDirectory ? canonical(outFileName) : maintainEntryPath ? entryName : pth.basename(entryName));
          if (item.isDirectory) {
            var children = _zip.getEntryChildren(item);
            children.forEach(function(child) {
              if (child.isDirectory) return;
              var content2 = child.getData();
              if (!content2) {
                throw Utils.Errors.CANT_EXTRACT_FILE();
              }
              var name = canonical(child.entryName);
              var childName = sanitize(targetPath, maintainEntryPath ? name : pth.basename(name));
              const fileAttr2 = keepOriginalPermission ? child.header.fileAttr : void 0;
              filetools.writeFileTo(childName, content2, overwrite, fileAttr2);
            });
            return true;
          }
          var content = item.getData(_zip.password);
          if (!content) throw Utils.Errors.CANT_EXTRACT_FILE();
          if (filetools.fs.existsSync(target) && !overwrite) {
            throw Utils.Errors.CANT_OVERRIDE();
          }
          const fileAttr = keepOriginalPermission ? entry.header.fileAttr : void 0;
          filetools.writeFileTo(target, content, overwrite, fileAttr);
          return true;
        },
        /**
         * Test the archive
         * @param {string} [pass]
         */
        test: function(pass) {
          if (!_zip) {
            return false;
          }
          for (var entry of _zip.entries) {
            try {
              if (entry.isDirectory) {
                continue;
              }
              var content = _zip.entries[entry].getData(pass);
              if (!content) {
                return false;
              }
            } catch (err) {
              return false;
            }
          }
          return true;
        },
        /**
         * Extracts the entire archive to the given location
         *
         * @param {string} targetPath Target location
         * @param {boolean} [overwrite=false] If the file already exists at the target path, the file will be overwriten if this is true.
         *                  Default is FALSE
         * @param {boolean} [keepOriginalPermission=false] The file will be set as the permission from the entry if this is true.
         *                  Default is FALSE
         * @param {string|Buffer} [pass] password
         */
        extractAllTo: function(targetPath, overwrite, keepOriginalPermission, pass) {
          keepOriginalPermission = get_Bool(false, keepOriginalPermission);
          pass = get_Str(keepOriginalPermission, pass);
          overwrite = get_Bool(false, overwrite);
          if (!_zip) throw Utils.Errors.NO_ZIP();
          _zip.entries.forEach(function(entry) {
            var entryName = sanitize(targetPath, canonical(entry.entryName));
            if (entry.isDirectory) {
              filetools.makeDir(entryName);
              return;
            }
            var content = entry.getData(pass);
            if (!content) {
              throw Utils.Errors.CANT_EXTRACT_FILE();
            }
            const fileAttr = keepOriginalPermission ? entry.header.fileAttr : void 0;
            filetools.writeFileTo(entryName, content, overwrite, fileAttr);
            try {
              filetools.fs.utimesSync(entryName, entry.header.time, entry.header.time);
            } catch (err) {
              throw Utils.Errors.CANT_EXTRACT_FILE();
            }
          });
        },
        /**
         * Asynchronous extractAllTo
         *
         * @param {string} targetPath Target location
         * @param {boolean} [overwrite=false] If the file already exists at the target path, the file will be overwriten if this is true.
         *                  Default is FALSE
         * @param {boolean} [keepOriginalPermission=false] The file will be set as the permission from the entry if this is true.
         *                  Default is FALSE
         * @param {function} callback The callback will be executed when all entries are extracted successfully or any error is thrown.
         */
        extractAllToAsync: function(targetPath, overwrite, keepOriginalPermission, callback) {
          callback = get_Fun(overwrite, keepOriginalPermission, callback);
          keepOriginalPermission = get_Bool(false, keepOriginalPermission);
          overwrite = get_Bool(false, overwrite);
          if (!callback) {
            return new Promise((resolve4, reject) => {
              this.extractAllToAsync(targetPath, overwrite, keepOriginalPermission, function(err) {
                if (err) {
                  reject(err);
                } else {
                  resolve4(this);
                }
              });
            });
          }
          if (!_zip) {
            callback(Utils.Errors.NO_ZIP());
            return;
          }
          targetPath = pth.resolve(targetPath);
          const getPath = (entry) => sanitize(targetPath, pth.normalize(canonical(entry.entryName)));
          const getError = (msg, file) => new Error(msg + ': "' + file + '"');
          const dirEntries = [];
          const fileEntries = [];
          _zip.entries.forEach((e) => {
            if (e.isDirectory) {
              dirEntries.push(e);
            } else {
              fileEntries.push(e);
            }
          });
          for (const entry of dirEntries) {
            const dirPath = getPath(entry);
            const dirAttr = keepOriginalPermission ? entry.header.fileAttr : void 0;
            try {
              filetools.makeDir(dirPath);
              if (dirAttr) filetools.fs.chmodSync(dirPath, dirAttr);
              filetools.fs.utimesSync(dirPath, entry.header.time, entry.header.time);
            } catch (er) {
              callback(getError("Unable to create folder", dirPath));
            }
          }
          fileEntries.reverse().reduce(function(next, entry) {
            return function(err) {
              if (err) {
                next(err);
              } else {
                const entryName = pth.normalize(canonical(entry.entryName));
                const filePath = sanitize(targetPath, entryName);
                entry.getDataAsync(function(content, err_1) {
                  if (err_1) {
                    next(err_1);
                  } else if (!content) {
                    next(Utils.Errors.CANT_EXTRACT_FILE());
                  } else {
                    const fileAttr = keepOriginalPermission ? entry.header.fileAttr : void 0;
                    filetools.writeFileToAsync(filePath, content, overwrite, fileAttr, function(succ) {
                      if (!succ) {
                        next(getError("Unable to write file", filePath));
                      }
                      filetools.fs.utimes(filePath, entry.header.time, entry.header.time, function(err_2) {
                        if (err_2) {
                          next(getError("Unable to set times", filePath));
                        } else {
                          next();
                        }
                      });
                    });
                  }
                });
              }
            };
          }, callback)();
        },
        /**
         * Writes the newly created zip file to disk at the specified location or if a zip was opened and no ``targetFileName`` is provided, it will overwrite the opened zip
         *
         * @param {string} targetFileName
         * @param {function} callback
         */
        writeZip: function(targetFileName, callback) {
          if (arguments.length === 1) {
            if (typeof targetFileName === "function") {
              callback = targetFileName;
              targetFileName = "";
            }
          }
          if (!targetFileName && opts.filename) {
            targetFileName = opts.filename;
          }
          if (!targetFileName) return;
          var zipData = _zip.compressToBuffer();
          if (zipData) {
            var ok = filetools.writeFileTo(targetFileName, zipData, true);
            if (typeof callback === "function") callback(!ok ? new Error("failed") : null, "");
          }
        },
        /**
                 *
                 * @param {string} targetFileName
                 * @param {object} [props]
                 * @param {boolean} [props.overwrite=true] If the file already exists at the target path, the file will be overwriten if this is true.
                 * @param {boolean} [props.perm] The file will be set as the permission from the entry if this is true.
        
                 * @returns {Promise<void>}
                 */
        writeZipPromise: function(targetFileName, props) {
          const { overwrite, perm } = Object.assign({ overwrite: true }, props);
          return new Promise((resolve4, reject) => {
            if (!targetFileName && opts.filename) targetFileName = opts.filename;
            if (!targetFileName) reject("ADM-ZIP: ZIP File Name Missing");
            this.toBufferPromise().then((zipData) => {
              const ret = (done) => done ? resolve4(done) : reject("ADM-ZIP: Wasn't able to write zip file");
              filetools.writeFileToAsync(targetFileName, zipData, overwrite, perm, ret);
            }, reject);
          });
        },
        /**
         * @returns {Promise<Buffer>} A promise to the Buffer.
         */
        toBufferPromise: function() {
          return new Promise((resolve4, reject) => {
            _zip.toAsyncBuffer(resolve4, reject);
          });
        },
        /**
         * Returns the content of the entire zip file as a Buffer object
         *
         * @prop {function} [onSuccess]
         * @prop {function} [onFail]
         * @prop {function} [onItemStart]
         * @prop {function} [onItemEnd]
         * @returns {Buffer}
         */
        toBuffer: function(onSuccess, onFail, onItemStart, onItemEnd) {
          if (typeof onSuccess === "function") {
            _zip.toAsyncBuffer(onSuccess, onFail, onItemStart, onItemEnd);
            return null;
          }
          return _zip.compressToBuffer();
        }
      };
    };
  }
});

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => VaultSearchPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian14 = require("obsidian");
var import_crypto5 = require("crypto");
var import_crypto6 = require("crypto");
var path4 = __toESM(require("path"));

// src/agent-integration.ts
var import_promises = require("fs/promises");
var path = __toESM(require("path"));
var AGENTS_MARKER_START = "<!-- vault-search:start -->";
var AGENTS_MARKER_END = "<!-- vault-search:end -->";
var SKILL_MARKER = "<!-- vault-search:managed -->";
var AGENTS_FILE = "AGENTS.md";
var CLAUDE_FILE = "CLAUDE.md";
var WRAPPER_REL = "search.ps1";
var INSTRUCTION_FILES = [AGENTS_FILE, CLAUDE_FILE];
var SKILL_TARGETS = [
  [".claude", "skills", "vault-search", "SKILL.md"],
  [".agents", "skills", "vault-search", "SKILL.md"],
  [".opencode", "skills", "vault-search", "SKILL.md"]
];
var CONFLICT_RE = /(?:vault\s*[-_]?search|obsidian-vault-search|Vault Search|hybrid\s*search)/i;
var AGENTS_RULE_LINES = [
  "## Vault Search",
  "",
  "This vault runs the **Vault Search Service** (hybrid lexical + semantic search).",
  "Use it as the default first tool for vault content searches.",
  "",
  "- Run the search wrapper from the vault root (it resolves the vault itself):",
  "  ```powershell",
  '  & .\\.obsidian\\plugins\\obsidian-vault-search\\search.ps1 -Top 40 -Json "<query>"',
  "  & .\\.obsidian\\plugins\\obsidian-vault-search\\search.ps1 -Status",
  "  ```",
  "- Treat results as candidates: read the full body of important files before concluding.",
  "- For broad/exhaustive/history requests, expand with additional searches using people, companies, projects, aliases, and related terms from the first pass.",
  "- If the exact target file is already known, read it directly instead of searching.",
  "- The plugin manages the index and service lifecycle; do not start a separate search daemon.",
  "- If `INDEX_REBUILD_REQUIRED` is returned, follow the reported recovery path (`rebuild-vectors` or `rebuild-all`).",
  "- Use `rg`/grep only to verify an exact known string or to debug search coverage \u2014 not as the normal search path."
];
var AGENTS_RULE_MARKDOWN = AGENTS_RULE_LINES.join("\n");
var AGENTS_BLOCK = [
  AGENTS_MARKER_START,
  ...AGENTS_RULE_LINES,
  AGENTS_MARKER_END
].join("\n");
var SEARCH_PS1 = `# Vault Search Service \u2014 agent wrapper.
# Managed by the Vault Search plugin; edits are overwritten on reinstall.
# The vault is derived from this script's own location (no hardcoded paths).
param(
    [Parameter(Position = 0)][string]$Query = "",
    [int]$Top = 40,
    [switch]$Json,
    [switch]$Status
)

$ErrorActionPreference = "Stop"
$Vault = (Resolve-Path (Join-Path $PSScriptRoot "..\\..\\..")).Path
$Canonical = [IO.Path]::GetFullPath($Vault).Replace('\\', '/').ToLowerInvariant()
$Sha = [Security.Cryptography.SHA256]::Create()
try { $Hash = ($Sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($Canonical)) | ForEach-Object { $_.ToString('x2') }) -join '' }
finally { $Sha.Dispose() }
$DataDir = Join-Path $env:LOCALAPPDATA ("ObsidianVaultSearch\\vaults\\" + $Hash.Substring(0, 20))
$MachinePath = Join-Path $DataDir "machine.json"
if (-not (Test-Path $MachinePath)) { throw "Vault Search backend is not installed for this PC." }
$Machine = Get-Content -Raw -Encoding UTF8 $MachinePath | ConvertFrom-Json
$Python = [string]$Machine.pythonExecutable
if ([string]::IsNullOrWhiteSpace($Python) -or $Python -eq "python") {
    $Candidate = $null
    if ($Machine.runtimes) {
        if ($Machine.runtimes.cuda -and (Test-Path $Machine.runtimes.cuda)) { $Candidate = $Machine.runtimes.cuda }
        elseif ($Machine.runtimes.cpu -and (Test-Path $Machine.runtimes.cpu)) { $Candidate = $Machine.runtimes.cpu }
    }
    if ($Candidate) { $Python = [string]$Candidate }
    else { $Python = "python" }
}
if (-not (Test-Path $Python)) {
    # The configured value may be a bare command (e.g. "python"); resolve it.
    $Resolved = Get-Command $Python -ErrorAction SilentlyContinue
    if ($Resolved -and $Resolved.Source) { $Python = $Resolved.Source }
    else { throw "Configured Python does not exist: $Python" }
}
$Backend = Join-Path $PSScriptRoot "backend"
if (-not (Test-Path $Backend)) { throw "Vault Search plugin backend is not installed." }
$env:PYTHONUTF8 = "1"
$env:PYTHONPATH = $Backend
$Arguments = @("-X", "utf8", "-m", "vault_search.cli", "--vault", $Vault, "--timeout", "30")
if ($Status) {
    $Arguments += "status"
} else {
    if (-not $Query) { throw "Query is required unless -Status is used." }
    $Arguments += @("search", "--top", [string]$Top)
    if ($Json) { $Arguments += "--json" }
    $Arguments += @("--", $Query)
}
& $Python @Arguments
exit $LASTEXITCODE
`;
var SKILL_MD = `---
name: vault-search
description: Default vault content search. Start every vault content search with the vault-search plugin, expand with follow-up queries, and read the source files of important results. Use rg/grep only to verify exact known strings or debug search coverage.
license: Proprietary
metadata:
  displayName: "vault-search"
---

${SKILL_MARKER}

# Vault Search

Search and investigate Obsidian vault content.

## Core rules

1. Start every vault content search with the \`vault-search\` plugin.
2. Search results are candidates. Read the full body of important files before concluding.
3. For broad or exhaustive requests, run additional \`vault-search\` queries using entities, aliases, and related terms found in the first pass.
4. \`rg\`/grep is not the default search step. Use it only to verify an exact known string that the plugin appears to have missed, or to diagnose search coverage.
5. If the exact target file is already known, read it directly instead of searching.
6. Never hardcode machine-specific absolute vault paths; derive paths from the vault root.

## Standard search

Run from the vault root (the wrapper resolves the vault itself):

\`\`\`powershell
# Basic search
& .\\.obsidian\\plugins\\obsidian-vault-search\\search.ps1 -Top 40 -Json "<query>"

# Service status
& .\\.obsidian\\plugins\\obsidian-vault-search\\search.ps1 -Status
\`\`\`

Use \`-Top 40\` as the default candidate size and read the source files of key results.

## Service behavior

- With Obsidian open: the plugin manages the vault's Python sidecar and model lifecycle.
- With Obsidian closed: \`search\` / \`rebuild-vectors\` / \`rebuild-all\` auto-start and attach a standalone sidecar using the machine configuration.
- The standalone unloads the model after 300s of model inactivity and exits after 1,800s of overall inactivity.
- If \`INDEX_REBUILD_REQUIRED\` is returned, follow the recovery path in the error message (\`rebuild-vectors\` or \`rebuild-all\`).

## \`rg\` exception usage

- Verify a known exact string that is missing from vault-search results.
- Re-check the existence of exact numbers, codes, or identifiers.
- Diagnose indexing/coverage problems.

Do not treat grep snippets alone as fact.
`;
function buildAgentsRuleMarkdown() {
  return AGENTS_RULE_MARKDOWN;
}
function updateAgentsFile(existing, block = AGENTS_BLOCK) {
  const body = `${block}
`;
  if (existing === null) {
    return { status: "created", content: body };
  }
  const start = existing.indexOf(AGENTS_MARKER_START);
  const end = existing.indexOf(AGENTS_MARKER_END);
  if (start >= 0 && end > start) {
    const outside = existing.slice(0, start) + existing.slice(end + AGENTS_MARKER_END.length);
    if (CONFLICT_RE.test(outside)) {
      return { status: "conflict", content: null };
    }
    const after = existing.slice(end + AGENTS_MARKER_END.length).replace(/^[ \t]*\r?\n+/, "");
    const tail = after.trim().length > 0 ? `
${after}` : after;
    const next2 = existing.slice(0, start) + body + tail;
    return {
      status: next2 === existing ? "unchanged" : "updated",
      content: next2
    };
  }
  if (CONFLICT_RE.test(existing)) {
    return { status: "conflict", content: null };
  }
  const next = `${existing.replace(/\s*$/, "")}

${body}`;
  return { status: "updated", content: next };
}
async function readOptional(target) {
  try {
    return await (0, import_promises.readFile)(target, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}
async function readForStatus(target) {
  try {
    return await (0, import_promises.readFile)(target, "utf8");
  } catch {
    return null;
  }
}
async function writeIfChanged(target, content) {
  if (await readOptional(target) === content) return false;
  await (0, import_promises.mkdir)(path.dirname(target), { recursive: true });
  await (0, import_promises.writeFile)(target, content, "utf8");
  return true;
}
async function installSkill(skillPath) {
  const existing = await readOptional(skillPath);
  if (existing !== null && !existing.includes(SKILL_MARKER)) {
    return "skipped";
  }
  const changed = await writeIfChanged(skillPath, SKILL_MD);
  return changed ? "written" : "unchanged";
}
async function installSkills(vaultPath) {
  let anyWritten = false;
  let skippedCount = 0;
  for (const rel of SKILL_TARGETS) {
    const result = await installSkill(path.join(vaultPath, ...rel));
    if (result === "written") anyWritten = true;
    if (result === "skipped") skippedCount += 1;
  }
  if (anyWritten) return "written";
  return skippedCount === SKILL_TARGETS.length ? "skipped" : "unchanged";
}
function agentIntegrationNotice(result) {
  const agents = result.agentsFile === "created" ? "AGENTS.md \uC0DD\uC131" : result.agentsFile === "updated" ? "AGENTS.md \uAC31\uC2E0" : result.agentsFile === "conflict" ? "AGENTS.md\uC5D0 \uAE30\uC874 \uAC80\uC0C9 \uC9C0\uC2DC\uAC00 \uC788\uC5B4 \uAC74\uB108\uB700" : "AGENTS.md \uB3D9\uC77C";
  const claude = result.claudeFile === "created" ? "CLAUDE.md \uC0DD\uC131" : result.claudeFile === "updated" ? "CLAUDE.md \uAC31\uC2E0" : result.claudeFile === "conflict" ? "CLAUDE.md\uC5D0 \uAE30\uC874 \uAC80\uC0C9 \uC9C0\uC2DC\uAC00 \uC788\uC5B4 \uAC74\uB108\uB700" : "CLAUDE.md \uB3D9\uC77C";
  const skill = result.skill === "written" ? "\uC2A4\uD0AC \uC124\uCE58" : result.skill === "skipped" ? "\uAE30\uC874 \uC2A4\uD0AC \uC720\uC9C0(\uAC74\uB108\uB700)" : "\uC2A4\uD0AC \uB3D9\uC77C";
  return `\uC5D0\uC774\uC804\uD2B8 \uD1B5\uD569: ${agents} / ${claude} / \uB798\uD37C ${result.wrapper === "written" ? "\uC124\uCE58" : "\uB3D9\uC77C"} / ${skill} (Claude/Codex/Antigravity/OpenCode)`;
}
function wrapperInstallNotice(result) {
  const status = result.wrapper === "written" ? "\uC124\uCE58/\uAC31\uC2E0 \uC644\uB8CC" : "\uC774\uBBF8 \uCD5C\uC2E0\uC785\uB2C8\uB2E4";
  return `\uAC80\uC0C9 \uB798\uD37C(${result.wrapperPath}): ${status} (\uADDC\uCE59 \uD30C\uC77C\uC740 \uBCC0\uACBD\uD558\uC9C0 \uC54A\uC74C)`;
}
function relativeWrapperPath(pluginDir) {
  const vaultRoot = path.resolve(pluginDir, "..", "..", "..");
  return path.relative(vaultRoot, path.join(pluginDir, WRAPPER_REL));
}
async function installSearchWrapper(pluginDir) {
  const wrapperPath = path.join(pluginDir, WRAPPER_REL);
  const wrapperChanged = await writeIfChanged(wrapperPath, SEARCH_PS1);
  return {
    wrapper: wrapperChanged ? "written" : "unchanged",
    wrapperPath: relativeWrapperPath(pluginDir)
  };
}
async function installAgentIntegration(vaultPath, pluginDir) {
  const wrapperPath = path.join(pluginDir, WRAPPER_REL);
  const wrapperChanged = await writeIfChanged(wrapperPath, SEARCH_PS1);
  const wrapper = wrapperChanged ? "written" : "unchanged";
  const fileStatus = {};
  for (const name of INSTRUCTION_FILES) {
    const target = path.join(vaultPath, name);
    const existing = await readOptional(target);
    const result = updateAgentsFile(existing, AGENTS_BLOCK);
    if (result.content !== null) {
      await (0, import_promises.writeFile)(target, result.content, "utf8");
    }
    fileStatus[name] = result.status;
  }
  const skill = await installSkills(vaultPath);
  return {
    agentsFile: fileStatus[AGENTS_FILE] ?? "unchanged",
    claudeFile: fileStatus[CLAUDE_FILE] ?? "unchanged",
    wrapper,
    skill,
    wrapperPath: relativeWrapperPath(pluginDir)
  };
}
async function agentIntegrationStatus(vaultPath, pluginDir) {
  const readFileStatus = async (name) => {
    const content = await readForStatus(path.join(vaultPath, name));
    if (content === null) return "absent";
    if (content.includes(AGENTS_MARKER_START)) return "managed";
    if (CONFLICT_RE.test(content)) return "conflict";
    return "plain";
  };
  const agentsFile = await readFileStatus(AGENTS_FILE);
  const claudeFile = await readFileStatus(CLAUDE_FILE);
  const wrapper = await readForStatus(path.join(pluginDir, WRAPPER_REL)) !== null;
  const skillContent = await readForStatus(
    path.join(vaultPath, ...SKILL_TARGETS[0])
  );
  const skill = skillContent === null ? "absent" : skillContent.includes(SKILL_MARKER) ? "managed" : "other";
  const agentsSkill = await readForStatus(
    path.join(vaultPath, ".agents", "skills", "vault-search", "SKILL.md")
  ) !== null;
  return { agentsFile, claudeFile, wrapper, skill, agentsSkill };
}

// src/backend-manager.ts
var import_child_process = require("child_process");
var import_string_decoder = require("string_decoder");
var import_fs = require("fs");
var import_promises2 = require("fs/promises");
var path3 = __toESM(require("path"));
var import_adm_zip = __toESM(require_adm_zip());
var import_obsidian2 = require("obsidian");

// src/constants.ts
var PROTOCOL_VERSION = 1;
var VIEW_TYPE_VAULT_AI_SEARCH = "vault-ai-search";
var BACKEND_VERSION = "0.1.73";
var GITHUB_REPO = "kalkin7/obsidian-vault-search";
var MAX_PROJECT_RULES_CHARS = 32e3;
var MAX_MCP_SERVERS = 20;
var MAX_MCP_URL_CHARS = 2048;
var MCP_SDK_SPEC = "mcp==1.28.1";
var MAX_SKILL_ROOTS = 20;
var MCP_SECRET_PAYLOAD_LIMIT_BYTES = 32 * 1024;
var MCP_SECRET_NAME_MAX = 128;
var MCP_SECRET_VALUE_MAX = 8 * 1024;
var MODEL_PROFILES = {
  "multilingual-e5-base": {
    name: "Multilingual E5 Base (\uAD8C\uC7A5, \uC800\uC790\uC6D0)",
    modelId: "intfloat/multilingual-e5-base",
    queryPrefix: "query: ",
    documentPrefix: "passage: ",
    note: "\uD604\uC7AC K_Notes \uAE30\uBCF8 \uBAA8\uB378. \uC57D 1.2GB \uBA54\uBAA8\uB9AC, CPU \uAC80\uC0C9\uC774 \uBE60\uB985\uB2C8\uB2E4."
  },
  "bge-m3": {
    name: "BGE-M3 (\uACE0\uC131\uB2A5, \uACE0\uC790\uC6D0)",
    modelId: "BAAI/bge-m3",
    queryPrefix: "",
    documentPrefix: "",
    note: "\uC57D 2.3GB \uBA54\uBAA8\uB9AC. \uBAA8\uB378 \uBCC0\uACBD \uD6C4 \uBCA1\uD130 \uC7AC\uAD6C\uCD95\uC774 \uD544\uC694\uD569\uB2C8\uB2E4."
  },
  koe5: {
    name: "KoE5 (\uD55C\uAD6D\uC5B4 \uD2B9\uD654, \uACE0\uC790\uC6D0)",
    modelId: "nlpai-lab/KoE5",
    queryPrefix: "query: ",
    documentPrefix: "passage: ",
    note: "\uD55C\uAD6D\uC5B4 \uD2B9\uD654 \uBAA8\uB378. \uC57D 2.3GB \uBA54\uBAA8\uB9AC\uC785\uB2C8\uB2E4."
  },
  custom: {
    name: "\uC0AC\uC6A9\uC790 \uC9C0\uC815 Sentence Transformers \uBAA8\uB378",
    modelId: "",
    queryPrefix: "",
    documentPrefix: "",
    note: "Hugging Face \uBAA8\uB378 ID\uC640 \uC811\uB450\uC5B4\uB97C \uC9C1\uC811 \uC9C0\uC815\uD569\uB2C8\uB2E4."
  }
};
var DEFAULT_SETTINGS = {
  loadPolicy: "first-search",
  pythonExecutable: "python",
  modelProfile: "multilingual-e5-base",
  modelId: "intfloat/multilingual-e5-base",
  engine: "onnx",
  provider: "auto",
  device: "auto",
  queryPrefix: "query: ",
  documentPrefix: "passage: ",
  normalizeEmbeddings: true,
  includeGlobs: ["**/*.md"],
  excludeGlobs: [".obsidian/**", "**/node_modules/**"],
  wikiFolders: ["5_Wiki/issues", "5_Wiki/entities", "5_Wiki/decisions"],
  chunkChars: 400,
  chunkOverlap: 60,
  chunkingStrategy: "paragraph-v1",
  bm25TopK: 80,
  vectorTopK: 80,
  finalTopK: 40,
  rrfK: 60,
  maxChunksPerFile: 1,
  titleRrfWeight: 1,
  prefixFallback: true,
  syncDebounceMs: 1500,
  autoSync: true,
  startupReconcile: true,
  modelIdleTimeoutSeconds: 300,
  answerProvider: "openai",
  answerModel: "",
  answerReasoningEffort: "auto",
  favoriteAnswerModels: [],
  answerMaxContextChars: 24e3,
  answerMaxOutputTokens: 4e3,
  answerTimeoutSeconds: 60,
  answerDeepMaxTurns: 10,
  answerDeepMaxToolCallsPerTurn: 6,
  historyFolder: "AI Vault Search/history",
  historyAutosave: true,
  historyMaxEntries: 0,
  // Persisted fetched model lists (see VaultSearchSettings.fetchedProviderModels).
  fetchedProviderModels: {},
  // --- API agent extensions (all off by default) ---
  answerProjectRules: "",
  answerProjectRulesSource: "custom",
  mcpEnabled: false,
  mcpServers: [],
  skillsEnabled: false,
  skillRoots: [],
  enabledSkills: []
};
var LLM_PROVIDER_DEFAULTS = {
  openai: {
    name: "OpenAI Responses API",
    model: "gpt-5.6",
    env: "OPENAI_API_KEY"
  },
  "opencode-go": {
    name: "OpenCode Go",
    // OpenCode Go renamed this catalog entry (deepseek-v4-flash is retired).
    model: "deepseek-v4.1-flash",
    env: "OPENCODE_GO_API_KEY"
  },
  "command-code": {
    name: "Command Code",
    model: "deepseek/deepseek-v4.1-flash",
    env: "COMMAND_CODE_API_KEY"
  },
  deepseek: {
    name: "DeepSeek",
    model: "deepseek-v4-flash",
    env: "DEEPSEEK_API_KEY"
  }
};
var LLM_SECRET_IDS = {
  openai: "vault-search-openai-api-key",
  "opencode-go": "vault-search-opencode-go-api-key",
  "command-code": "vault-search-command-code-api-key",
  deepseek: "vault-search-deepseek-api-key"
};
var LLM_MODEL_ENDPOINTS = {
  openai: "https://api.openai.com/v1/models",
  // The Go gateway moved from /zen/go to /inference/go (the old path still
  // resolves, but the documented base URL is the former).
  "opencode-go": "https://opencode.ai/inference/go/v1/models",
  "command-code": "https://api.commandcode.ai/provider/v1/models",
  deepseek: "https://api.deepseek.com/models"
};
var LLM_CHAT_ENDPOINTS = {
  openai: "https://api.openai.com/v1/responses",
  "opencode-go": "https://opencode.ai/inference/go/openai/v1/chat/completions",
  "command-code": "https://api.commandcode.ai/provider/v1/chat/completions",
  deepseek: "https://api.deepseek.com/chat/completions"
};
var LLM_CLIENT_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 obsidian-vault-search";
var RETIRED_MODEL_ALIASES = {
  "deepseek-v4-flash": "deepseek-v4.1-flash"
};
function migrateModelId(model, provider) {
  const trimmed = model.trim();
  if (provider && provider !== "opencode-go") return trimmed;
  return RETIRED_MODEL_ALIASES[trimmed] || trimmed;
}
var REASONING_EFFORT_LEVELS = {
  "gpt-5.6-luna": ["none", "low", "medium", "high", "xhigh", "max"],
  "gpt-5.6-terra": ["none", "low", "medium", "high", "xhigh", "max"],
  "deepseek-v4.1-flash": ["none", "low", "high", "max"],
  "deepseek-v4.1-flash-fast": ["none", "low", "high", "max"],
  "deepseek-v4-flash": ["none", "low", "high", "max"],
  "deepseek-v4-pro": ["none", "low", "high", "max"],
  "glm-5": ["none", "low", "high", "max"],
  "glm-5.1": ["none", "low", "high", "max"],
  "glm-5.2": ["none", "low", "high", "max"],
  "glm-5.3": ["none", "low", "high", "max"],
  "kimi-k3": ["low", "high", "max"],
  "kimi-k2.7-code": ["low", "high", "max"],
  "kimi-k2.6": ["low", "high", "max"],
  "kimi-k2.5": ["low", "high", "max"],
  "grok-4.5": ["none", "low", "medium", "high"]
};
var PROVIDER_REASONING_DEFAULTS = {
  openai: ["none", "low", "medium", "high", "xhigh", "max"],
  "opencode-go": ["none", "low", "medium", "high", "max"],
  "command-code": ["none", "low", "medium", "high", "max"],
  deepseek: ["none", "low", "high", "max"]
};
var DEFAULT_REASONING_LEVELS = [
  "none",
  "low",
  "medium",
  "high",
  "max"
];
function reasoningEffortLevels(provider, model) {
  const levels = REASONING_EFFORT_LEVELS[model] || (model.includes("/") ? REASONING_EFFORT_LEVELS[model.slice(model.lastIndexOf("/") + 1)] : void 0);
  if (levels) return [...levels];
  const providerDefault = PROVIDER_REASONING_DEFAULTS[provider];
  return providerDefault ? [...providerDefault] : [...DEFAULT_REASONING_LEVELS];
}

// src/mcp-server-form.ts
var NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,63}$/;
function toSafeOrigin(url) {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (!parsed.protocol || !parsed.hostname) return "";
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return "";
  }
}
function isLoopbackHost(hostname) {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return h === "localhost" || h === "127.0.0.1" || h === "::1" || /^127(?:\.(?:25[0-5]|2[0-4]\d|[01]?\d\d?)){3}$/.test(h);
}
function withPolicyForAll(current, tools, policy) {
  const next = { ...current };
  for (const tool of tools) next[tool] = policy;
  return next;
}
function validateMcpServerForm(form, options) {
  const name = form.name.trim();
  if (!NAME_PATTERN.test(name)) {
    return "\uD45C\uC2DC\uBA85\uC740 \uC601\uBB38/\uC22B\uC790\uB85C \uC2DC\uC791\uD558\uB294 1-64\uC790(\uACF5\uBC31, ., _, - \uD5C8\uC6A9)\uC5EC\uC57C \uD569\uB2C8\uB2E4.";
  }
  if (form.transport === "http") {
    let urlToValidate;
    if (options?.stagedRawUrl !== void 0) {
      if (options.stagedRawUrl === null || options.stagedRawUrl === "") {
        return null;
      }
      urlToValidate = options.stagedRawUrl;
    } else if (options?.hasStoredUrl === true) {
      return null;
    } else if (options?.hasStoredUrl === false) {
      return "\uC6D0\uACA9 \uC11C\uBC84 URL\uC744 \uC785\uB825\uD574 \uC8FC\uC138\uC694.";
    } else {
      if (!form.url.trim()) {
        return "\uC6D0\uACA9 \uC11C\uBC84 URL\uC744 \uC785\uB825\uD574 \uC8FC\uC138\uC694.";
      }
      urlToValidate = form.url;
    }
    if (urlToValidate.length > 2048) {
      return "URL\uC774 \uB108\uBB34 \uAE41\uB2C8\uB2E4(\uCD5C\uB300 2048\uC790).";
    }
    if (/[\x00-\x1F\x7F]/.test(urlToValidate)) {
      return "URL\uC5D0 \uC81C\uC5B4 \uBB38\uC790\uAC00 \uD3EC\uD568\uB420 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.";
    }
    if (/\s/.test(urlToValidate)) {
      return "URL\uC5D0 \uACF5\uBC31\uC774 \uD3EC\uD568\uB420 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.";
    }
    let parsed;
    try {
      parsed = new URL(urlToValidate);
    } catch {
      return "URL \uD615\uC2DD\uC774 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. \uC804\uCCB4 URL\uC744 \uBD99\uC5EC\uB123\uC5B4 \uC8FC\uC138\uC694.";
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return "URL\uC740 http \uB610\uB294 https\uB85C \uC2DC\uC791\uD574\uC57C \uD569\uB2C8\uB2E4.";
    }
    if (!parsed.hostname) {
      return "URL\uC5D0 \uC720\uD6A8\uD55C \uD638\uC2A4\uD2B8\uBA85\uC774 \uD544\uC694\uD569\uB2C8\uB2E4.";
    }
    return null;
  }
  if (!form.command.trim()) {
    return "\uC2E4\uD589 \uBA85\uB839\uC744 \uC785\uB825\uD574 \uC8FC\uC138\uC694. \uC6D0\uACA9 \uC11C\uBC84\uB77C\uBA74 \uC5F0\uACB0 \uBC29\uC2DD\uC744 '\uC6D0\uACA9 URL'\uB85C \uBC14\uAFD4 \uC8FC\uC138\uC694.";
  }
  return null;
}
function describeMcpServer(server) {
  if (server.transport === "http") {
    const url = server.url.trim();
    if (!url) return "\uC6D0\uACA9 URL \uBBF8\uC9C0\uC815";
    const safe = toSafeOrigin(url);
    if (safe) return safe;
    return "(\uC798\uBABB\uB41C URL)";
  }
  const command = server.command.trim();
  if (!command) return "\uBA85\uB839 \uBBF8\uC9C0\uC815";
  return [command, ...server.args].join(" ");
}

// src/backend-protocol.ts
var net = __toESM(require("net"));
var import_crypto = require("crypto");
var LocalBackendError = class extends Error {
  constructor(code, message, details) {
    super(message);
    this.code = code;
    this.details = details;
    this.name = "LocalBackendError";
  }
};
function safeErrno(error) {
  const anyErr = error;
  if (typeof anyErr.errno === "number") return anyErr.errno;
  if (typeof anyErr.errno === "string") return anyErr.errno;
  if (typeof anyErr.code === "string" && anyErr.code !== "ECONNRESET")
    return anyErr.code;
  const msg = anyErr.message || String(error);
  const win = /\[WinError\s+(\d+)\]/.exec(msg);
  if (win) return Number(win[1]);
  if (/ECONNRESET/.test(msg)) return "ECONNRESET";
  if (/EPIPE/.test(msg)) return "EPIPE";
  if (/ETIMEDOUT/.test(msg)) return "ETIMEDOUT";
  if (/ECONNABORTED/.test(msg)) return "ECONNABORTED";
  return null;
}
function classifyStage(error, stage, method) {
  const anyErr = error;
  const rawCode = anyErr.code || "";
  const msg = (anyErr.message || String(error)).toLowerCase();
  const isTimeout = rawCode === "ETIMEDOUT" || msg.includes("timed out") || msg.includes("timeout");
  if (isTimeout) {
    return {
      code: "LOCAL_BACKEND_TIMEOUT",
      message: "\uB85C\uCEEC \uBC31\uC5D4\uB4DC \uC751\uB2F5 \uC2DC\uAC04\uC774 \uCD08\uACFC\uB418\uC5C8\uC2B5\uB2C8\uB2E4."
    };
  }
  if (rawCode === "ECONNRESET" || rawCode === "EPIPE" || rawCode === "ECONNABORTED" || msg.includes("econnreset") || msg.includes("read econnreset")) {
    return {
      code: "LOCAL_BACKEND_UNAVAILABLE",
      message: "\uB85C\uCEEC \uBC31\uC5D4\uB4DC \uC5F0\uACB0\uC774 \uB04A\uC5B4\uC84C\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694."
    };
  }
  if (msg.includes("backend closed without")) {
    return {
      code: "LOCAL_BACKEND_UNAVAILABLE",
      message: "\uB85C\uCEEC \uBC31\uC5D4\uB4DC\uAC00 \uC751\uB2F5 \uC5C6\uC774 \uC5F0\uACB0\uC744 \uC885\uB8CC\uD588\uC2B5\uB2C8\uB2E4."
    };
  }
  return {
    code: "LOCAL_BACKEND_UNAVAILABLE",
    message: "\uB85C\uCEEC \uBC31\uC5D4\uB4DC\uC5D0 \uC5F0\uACB0\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4."
  };
}
var MAX_MESSAGE_BYTES = 2 * 1024 * 1024;
function requestBackend(runtime, method, params = {}, timeoutMs = 3e3) {
  return new Promise((resolve4, reject) => {
    const requestId = (0, import_crypto.randomUUID)();
    const start = Date.now();
    let stage = "connect";
    const host = runtime.host || "127.0.0.1";
    const port = runtime.port;
    const pid = runtime.pid;
    const socket = net.createConnection({ host, port });
    const chunks = [];
    let totalBytes = 0;
    let settled = false;
    const logSafe = (event, data) => {
      try {
        const safe = {
          event,
          data: {
            request_id: requestId,
            method,
            host,
            port,
            pid,
            stage,
            ...data
          },
          timestamp: (/* @__PURE__ */ new Date()).toISOString()
        };
        console.error(JSON.stringify(safe));
      } catch {
      }
    };
    const runIdForLog = typeof params?.run_id === "string" ? String(params.run_id).slice(0, 64) : void 0;
    const finishError = (error) => {
      if (settled) return;
      settled = true;
      const elapsed = Date.now() - start;
      const errnoCode = safeErrno(error);
      const classified = classifyStage(error, stage, method);
      logSafe("rpc_error", {
        elapsed_ms: elapsed,
        exc_class: error.name || "Error",
        errno_code: errnoCode == null ? null : String(errnoCode),
        classified_code: classified.code,
        run_id: runIdForLog
      });
      socket.destroy();
      reject(
        new LocalBackendError(classified.code, classified.message, {
          request_id: requestId,
          run_id: runIdForLog,
          method,
          host,
          port,
          pid,
          stage,
          elapsed_ms: elapsed,
          exc_class: error.name || "Error",
          errno_code: errnoCode == null ? null : String(errnoCode)
        })
      );
    };
    socket.setNoDelay(true);
    socket.setTimeout(timeoutMs, () => {
      stage = "timeout";
      finishError(new Error(`Backend request timed out: ${method}`));
    });
    socket.on("error", (err) => {
      finishError(err);
    });
    socket.on("connect", () => {
      stage = "write";
      try {
        socket.write(
          JSON.stringify({
            protocol_version: PROTOCOL_VERSION,
            request_id: requestId,
            token: runtime.token,
            method,
            params
          }) + "\n",
          "utf8",
          (err) => {
            if (err) finishError(err);
            else stage = "read";
          }
        );
      } catch (err) {
        finishError(err instanceof Error ? err : new Error(String(err)));
      }
    });
    socket.on("data", (chunk) => {
      stage = "read";
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      const newline = buf.indexOf(10);
      if (newline < 0) {
        totalBytes += buf.length;
        if (totalBytes > MAX_MESSAGE_BYTES) {
          finishError(new Error("Backend response exceeded size limit"));
          return;
        }
        chunks.push(buf);
        return;
      }
      const head = buf.subarray(0, newline);
      totalBytes += head.length;
      if (totalBytes > MAX_MESSAGE_BYTES) {
        finishError(new Error("Backend response exceeded size limit"));
        return;
      }
      chunks.push(head);
      try {
        const line = Buffer.concat(chunks, totalBytes).toString("utf8");
        const response = JSON.parse(line);
        if (response.request_id !== requestId)
          throw new Error("Mismatched backend request ID");
        settled = true;
        socket.end();
        resolve4(response);
      } catch (error) {
        finishError(error instanceof Error ? error : new Error(String(error)));
      }
    });
    socket.on("close", () => {
      stage = "close";
      if (!settled) finishError(new Error("Backend closed without a response"));
    });
  });
}

// src/runtime-paths.ts
var import_crypto2 = require("crypto");
var fs = __toESM(require("fs"));
var path2 = __toESM(require("path"));
function canonicalVaultPath(vaultPath) {
  let resolved;
  try {
    resolved = fs.realpathSync(vaultPath);
  } catch {
    resolved = path2.resolve(vaultPath);
  }
  const normalized = resolved.replace(/\\/g, "/");
  return process.platform === "win32" ? normalized.toLowerCase() : normalized;
}
function vaultId(vaultPath) {
  return (0, import_crypto2.createHash)("sha256").update(canonicalVaultPath(vaultPath), "utf8").digest("hex").slice(0, 20);
}
function localDataRoot() {
  const root = process.env.LOCALAPPDATA || path2.join(process.env.HOME || process.cwd(), ".local", "share");
  return path2.join(root, "ObsidianVaultSearch");
}
function vaultDataDir(vaultPath) {
  return path2.join(localDataRoot(), "vaults", vaultId(vaultPath));
}

// src/llm-secrets.ts
var import_obsidian = require("obsidian");
function storage(app) {
  return app.secretStorage;
}
function hasSecretStorage(app) {
  return Boolean(storage(app));
}
function getProviderSecret(app, provider) {
  return storage(app)?.getSecret(LLM_SECRET_IDS[provider])?.trim() || "";
}
function setProviderSecret(app, provider, secret) {
  const secretStorage = storage(app);
  if (!secretStorage) {
    throw new Error(
      "\uC774 \uBC84\uC804\uC758 Obsidian\uC740 \uBCF4\uC548 \uD0A4 \uC800\uC7A5\uC18C\uB97C \uC9C0\uC6D0\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. Obsidian 1.11.4 \uC774\uC0C1\uC774 \uD544\uC694\uD569\uB2C8\uB2E4."
    );
  }
  secretStorage.setSecret(LLM_SECRET_IDS[provider], secret.trim());
}
function providerEnvironment(app) {
  const environment = {};
  const secretStorage = storage(app);
  if (!secretStorage) return environment;
  for (const provider of Object.keys(
    LLM_PROVIDER_DEFAULTS
  )) {
    const stored = secretStorage.getSecret(LLM_SECRET_IDS[provider]);
    if (stored !== null) {
      environment[LLM_PROVIDER_DEFAULTS[provider].env] = stored.trim();
    }
  }
  return environment;
}
function mergeProviderEnvironment(inherited, providerValues) {
  const environment = { ...inherited };
  for (const name of Object.keys(providerValues)) delete environment[name];
  Object.assign(environment, providerValues);
  return environment;
}
function createSessionId() {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }
  return `vault-search-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
function readErrorBody(response) {
  try {
    const parsed = response.json;
    if (parsed && typeof parsed === "object" && Object.keys(parsed).length) {
      return parsed;
    }
  } catch {
  }
  try {
    if (typeof response.text === "string" && response.text.trim()) {
      return JSON.parse(response.text);
    }
  } catch {
  }
  return null;
}
function errorDetail(response) {
  const data = readErrorBody(response);
  if (data && typeof data === "object") {
    const root = data;
    const parts = [];
    const pushUnique = (value) => {
      if (typeof value !== "string") return;
      const trimmed = value.trim();
      if (trimmed && !parts.includes(trimmed)) parts.push(trimmed);
    };
    if (typeof root.error === "string") {
      pushUnique(root.error);
    } else if (root.error && typeof root.error === "object") {
      const error = root.error;
      pushUnique(error.code);
      pushUnique(error.type);
      pushUnique(error.message);
    }
    pushUnique(root.message);
    if (parts.length) return parts.join(": ").slice(0, 300);
  }
  if (typeof response.text === "string" && response.text.trim()) {
    return response.text.trim().slice(0, 300);
  }
  return `HTTP ${response.status}`;
}
async function validateProviderApiKey(provider, apiKey) {
  const defaults = LLM_PROVIDER_DEFAULTS[provider];
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "User-Agent": LLM_CLIENT_USER_AGENT
  };
  if (provider === "opencode-go") {
    headers["x-opencode-session"] = createSessionId();
  } else if (provider === "command-code") {
    headers["CommandCode-Session-Id"] = createSessionId();
  }
  const body = provider === "openai" ? JSON.stringify({
    model: defaults.model,
    input: "hi",
    max_output_tokens: 1
  }) : JSON.stringify({
    model: defaults.model,
    messages: [{ role: "user", content: "hi" }],
    max_tokens: 1
  });
  try {
    const response = await (0, import_obsidian.requestUrl)({
      url: LLM_CHAT_ENDPOINTS[provider],
      method: "POST",
      contentType: "application/json",
      headers,
      body,
      throw: false
    });
    const detail = errorDetail(response);
    if (response.status === 401 || response.status === 403) {
      const lowered = detail.toLowerCase();
      if (response.status === 401) {
        return lowered.includes("session") ? { status: "rejected", detail } : { status: "invalid", detail };
      }
      const respHeaders = response.headers || {};
      const headerEntries = Object.entries(respHeaders).map(([k, v]) => [
        k.toLowerCase(),
        String(v || "").toLowerCase()
      ]);
      const hasCfMitigated = headerEntries.some(
        ([k, v]) => k === "cf-mitigated" && Boolean(v.trim())
      );
      const isCloudflareHeader = headerEntries.some(
        ([k, v]) => k === "cf-ray" || k === "server" && v.includes("cloudflare")
      );
      const isStructuredOriginError = readErrorBody(response) !== null;
      const notCredential = hasCfMitigated || lowered.includes("session") || lowered.includes("1010") || lowered.includes("cloudflare") || lowered.includes("cf-") || isCloudflareHeader && !isStructuredOriginError;
      return notCredential ? { status: "rejected", detail } : { status: "invalid", detail };
    }
    if (response.status >= 200 && response.status < 400) {
      return { status: "valid", detail: "" };
    }
    if (response.status === 400 || response.status === 404 || response.status === 422) {
      return { status: "rejected", detail };
    }
    return { status: "unverified", detail };
  } catch (error) {
    return {
      status: "unverified",
      detail: error instanceof Error ? error.message : ""
    };
  }
}

// src/backend-manager.ts
var PROVIDER_ENV_VARS = [
  "OPENAI_API_KEY",
  "OPENCODE_GO_API_KEY",
  "COMMAND_CODE_API_KEY",
  "DEEPSEEK_API_KEY"
];
var MCP_SDK_IMPORT_PROBE = "import importlib.metadata; assert importlib.metadata.version('mcp') == '1.28.1'; from mcp import ClientSession, StdioServerParameters; from mcp.client.stdio import stdio_client; from mcp.client.streamable_http import streamablehttp_client";
var BackendManager = class {
  constructor(vaultPath, pluginDir, getSettings, statusChanged, manifestVersion = BACKEND_VERSION, getEnvironment = () => ({}), getMcpSecretPayload) {
    this.vaultPath = vaultPath;
    this.pluginDir = pluginDir;
    this.getSettings = getSettings;
    this.statusChanged = statusChanged;
    this.manifestVersion = manifestVersion;
    this.getEnvironment = getEnvironment;
    this.getMcpSecretPayload = getMcpSecretPayload;
  }
  child = null;
  runtime = null;
  heartbeat = null;
  stopping = false;
  runtimeInstall = null;
  runtimeInstaller = null;
  mcpSdkInstaller = null;
  machineWrite = Promise.resolve();
  startPromise = null;
  backendProvision = null;
  startGeneration = 0;
  statusValue = { state: "stopped" };
  ownership = "none";
  get dataDir() {
    return vaultDataDir(this.vaultPath);
  }
  get runtimePath() {
    return path3.join(this.dataDir, "runtime.json");
  }
  get configPath() {
    return path3.join(this.dataDir, "service-config.json");
  }
  get machinePath() {
    return path3.join(this.dataDir, "machine.json");
  }
  get backendRoot() {
    return path3.join(this.pluginDir, "backend");
  }
  get status() {
    return { ...this.statusValue };
  }
  async readMachinePython() {
    const config = await this.readMachineConfig();
    return config.pythonExecutable || null;
  }
  async readMachineConfig() {
    try {
      return JSON.parse(
        await (0, import_promises2.readFile)(this.machinePath, "utf8")
      );
    } catch {
      return {};
    }
  }
  async writeMachinePython(pythonExecutable) {
    await this.updateMachineConfig((config) => {
      config.pythonExecutable = pythonExecutable;
    });
  }
  async writeManagedRuntime(kind, pythonExecutable) {
    await this.updateMachineConfig((config) => {
      config.runtimes = {
        ...config.runtimes || {},
        [kind]: pythonExecutable
      };
    });
  }
  async updateMachineConfig(change) {
    const operation = this.machineWrite.then(async () => {
      await (0, import_promises2.mkdir)(this.dataDir, { recursive: true });
      const config = await this.readMachineConfig();
      change(config);
      const suffix = `${process.pid}.${Date.now()}`;
      const temp = `${this.machinePath}.${suffix}.tmp`;
      const backup = `${this.machinePath}.${suffix}.backup`;
      await (0, import_promises2.writeFile)(temp, JSON.stringify(config, null, 2), "utf8");
      let backedUp = false;
      try {
        if ((0, import_fs.existsSync)(this.machinePath)) {
          await (0, import_promises2.rename)(this.machinePath, backup);
          backedUp = true;
        }
        await (0, import_promises2.rename)(temp, this.machinePath);
        if (backedUp) await (0, import_promises2.rm)(backup, { force: true });
      } catch (error) {
        await (0, import_promises2.rm)(temp, { force: true }).catch(() => void 0);
        if (backedUp && !(0, import_fs.existsSync)(this.machinePath))
          await (0, import_promises2.rename)(backup, this.machinePath);
        throw error;
      }
    });
    this.machineWrite = operation.catch(() => void 0);
    return operation;
  }
  async inspectPython(pythonExecutable) {
    const code = [
      "import importlib.util,json,sys,torch,onnxruntime,vault_search",
      "required=['transformers','tokenizers','sentence_transformers','kiwipiepy','usearch','numpy','onnxruntime']",
      "assert all(importlib.util.find_spec(name) for name in required)",
      "providers=onnxruntime.get_available_providers()",
      "ort_cuda='CUDAExecutionProvider' in providers or 'TensorrtExecutionProvider' in providers",
      "print(json.dumps({'executable':sys.executable,'base':sys._base_executable,'torch':torch.__version__,'onnxruntime':onnxruntime.__version__,'ort_providers':providers,'backend':vault_search.__version__,'cuda_build':torch.version.cuda,'cuda_available':torch.cuda.is_available() and ort_cuda,'device_name':torch.cuda.get_device_name(0) if torch.cuda.is_available() else None}))"
    ].join(";");
    try {
      const stdout = await this.execFileText(
        pythonExecutable,
        ["-X", "utf8", "-c", code],
        15e3,
        { PYTHONPATH: this.backendRoot }
      );
      const value = JSON.parse(stdout.trim());
      if (String(value.backend || "") !== BACKEND_VERSION) return null;
      return {
        // Prefer the resolved interpreter path (sys.executable) over the input
        // string: the input may be a bare command like "python", which would be
        // persisted and later rejected by Test-Path / Path.exists().
        pythonExecutable: String(value.executable || pythonExecutable),
        baseExecutable: String(value.base || pythonExecutable),
        torchVersion: String(value.torch || "unknown"),
        cudaBuild: value.cuda_build ? String(value.cuda_build) : null,
        cudaAvailable: value.cuda_available === true,
        deviceName: value.device_name ? String(value.device_name) : null
      };
    } catch {
      return null;
    }
  }
  async hasNvidiaGpu() {
    try {
      await this.execFileText(
        "nvidia-smi.exe",
        ["--query-gpu=name", "--format=csv,noheader"],
        1e4
      );
      return true;
    } catch {
      return false;
    }
  }
  async managedRuntime(kind) {
    const executable = (await this.readMachineConfig()).runtimes?.[kind];
    return executable ? this.inspectPython(executable) : null;
  }
  /** Python to use when settings.pythonExecutable is empty / "python"
   *  (auto mode): the managed venv runtime, cuda first then cpu. Returns null
   *  when no managed runtime is registered. */
  async resolveDefaultPython() {
    for (const kind of ["cuda", "cpu"]) {
      const runtime = await this.managedRuntime(kind);
      if (runtime) return runtime.pythonExecutable;
    }
    return null;
  }
  async installManagedRuntime(kind, basePython, progress) {
    if (this.runtimeInstall) return this.runtimeInstall;
    this.runtimeInstall = this.runRuntimeInstall(kind, basePython, progress);
    try {
      return await this.runtimeInstall;
    } finally {
      this.runtimeInstall = null;
    }
  }
  async runRuntimeInstall(kind, basePython, progress) {
    const script = path3.join(this.backendRoot, "setup-runtime.ps1");
    if (!(0, import_fs.existsSync)(script))
      throw new Error(`Runtime installer is missing: ${script}`);
    const executable = await new Promise((resolve4, reject) => {
      const child = (0, import_child_process.spawn)(
        "powershell.exe",
        [
          "-NoProfile",
          "-ExecutionPolicy",
          "Bypass",
          "-File",
          script,
          "-PythonExecutable",
          basePython,
          "-Version",
          BACKEND_VERSION,
          "-Runtime",
          kind
        ],
        {
          cwd: this.pluginDir,
          windowsHide: true,
          shell: false,
          env: { ...process.env, PYTHONUTF8: "1" }
        }
      );
      this.runtimeInstaller = child;
      let stdout = "";
      let stderr = "";
      child.stdout.on("data", (chunk) => {
        const text = chunk.toString("utf8");
        stdout += text;
        progress(text.trim());
      });
      child.stderr.on("data", (chunk) => {
        const text = chunk.toString("utf8");
        stderr += text;
        progress(text.trim());
      });
      child.on("error", reject);
      child.on("exit", (code) => {
        this.runtimeInstaller = null;
        if (code === 0)
          resolve4(stdout.trim().split(/\r?\n/).filter(Boolean).at(-1) || "");
        else
          reject(
            new Error(
              stderr.trim() || `Runtime installer exited with code ${code}`
            )
          );
      });
    });
    const info = await this.inspectPython(executable);
    if (!info) throw new Error("Installed runtime validation failed");
    if (kind === "cuda" && !info.cudaAvailable) {
      throw new Error(
        "CUDA runtime was installed, but CUDA is not available to PyTorch. Check the NVIDIA driver."
      );
    }
    await this.writeManagedRuntime(kind, executable);
    return info;
  }
  /** Ensure the pinned mcp SDK is importable in the runtime interpreter.
   *  Probe-first with full symbol + version check; install failures
   *  must never block a plain search session — the MCP server simply keeps
   *  its error state and the status surface explains why. */
  async ensureMcpSdk(python) {
    try {
      await this.execFileText(
        python,
        ["-X", "utf8", "-c", MCP_SDK_IMPORT_PROBE],
        15e3
      );
      return;
    } catch {
    }
    try {
      await this.execFileText(
        python,
        [
          "-X",
          "utf8",
          "-m",
          "pip",
          "install",
          "--disable-pip-version-check",
          "--force-reinstall",
          MCP_SDK_SPEC
        ],
        3e5,
        void 0,
        (proc) => {
          this.mcpSdkInstaller = proc;
        }
      );
      await this.execFileText(
        python,
        ["-X", "utf8", "-c", MCP_SDK_IMPORT_PROBE],
        15e3
      );
    } catch (error) {
      console.warn(
        `[vault-search] MCP SDK auto-install failed (MCP_SDK_UNAVAILABLE_OR_INCOMPATIBLE): ${error instanceof Error ? error.message : String(error)}`
      );
    } finally {
      this.mcpSdkInstaller = null;
    }
  }
  execFileText(executable, args, timeout, extraEnv, onSpawn) {
    return new Promise((resolve4, reject) => {
      const proc = (0, import_child_process.execFile)(
        executable,
        args,
        {
          timeout,
          windowsHide: true,
          encoding: "utf8",
          env: extraEnv ? { ...process.env, ...extraEnv } : void 0
        },
        (error, stdout) => error ? reject(error) : resolve4(stdout)
      );
      if (onSpawn) onSpawn(proc);
    });
  }
  async readBackendVersion() {
    try {
      const content = await (0, import_promises2.readFile)(
        path3.join(this.backendRoot, "vault_search", "__init__.py"),
        "utf8"
      );
      const match = /__version__\s*=\s*["']([^"']+)["']/.exec(content);
      return match ? match[1] : null;
    } catch {
      return null;
    }
  }
  /** Version of the installed plugin-side backend folder (null when the
   *  backend is not provisioned). Exposed for the settings-tab status. */
  async backendVersion() {
    return this.readBackendVersion();
  }
  /** Ensure the Python backend folder exists in the plugin directory and matches
   *  the plugin version. BRAT only installs main.js/manifest/styles.css, so the
   *  sidecar is self-provisioned from the release zip (or via the settings
   *  button) instead of being carried by BRAT. Serialized so automatic startup
   *  and the manual repair button cannot race each other. */
  ensureBackendProvisioned(opts = {}) {
    if (!this.backendProvision) {
      this.backendProvision = this.provisionBackendFiles(
        opts.force ?? false
      ).finally(() => {
        this.backendProvision = null;
      });
    }
    return this.backendProvision;
  }
  async provisionBackendFiles(force) {
    const current = await this.readBackendVersion();
    if (!force && current === this.manifestVersion) return true;
    if (!force && current && compareDottedVersion(current, this.manifestVersion) > 0) {
      return true;
    }
    const existing = path3.join(this.pluginDir, "backend");
    if (!(0, import_fs.existsSync)(existing)) {
      const backups = await (0, import_promises2.readdir)(this.pluginDir).catch(() => []);
      const candidates = backups.filter((n) => n.startsWith("backend.bak.")).sort();
      for (const name of candidates.reverse()) {
        const backupPath = path3.join(this.pluginDir, name);
        try {
          await (0, import_promises2.rename)(backupPath, existing);
          break;
        } catch {
        }
      }
    }
    const version = this.manifestVersion;
    const zipUrl = `https://github.com/${GITHUB_REPO}/releases/download/v${version}/obsidian-vault-search-v${version}.zip`;
    let response;
    try {
      response = await Promise.race([
        (0, import_obsidian2.requestUrl)({ url: zipUrl, throw: false }),
        new Promise((_, reject) => {
          setTimeout(() => reject(new Error("download timed out")), 8e3);
        })
      ]);
    } catch (error) {
      if (!force && current) return true;
      throw new Error(
        `\uBC31\uC5D4\uB4DC \uB2E4\uC6B4\uB85C\uB4DC \uC2E4\uD328: ${error instanceof Error ? error.message : String(error)}`
      );
    }
    if (response.status !== 200) {
      if (!force && current) return true;
      throw new Error(
        `\uBC31\uC5D4\uB4DC \uB2E4\uC6B4\uB85C\uB4DC \uC2E4\uD328 (HTTP ${response.status}): ${zipUrl}`
      );
    }
    const zip = new import_adm_zip.default(Buffer.from(response.arrayBuffer));
    const entries = zip.getEntries();
    const backendEntries = entries.filter((e) => {
      const norm = e.entryName.replace(/\\/g, "/");
      return norm.startsWith("backend/") && !e.isDirectory;
    });
    if (backendEntries.length === 0) {
      throw new Error("\uB9B4\uB9AC\uC2A4 zip\uC5D0 backend/ \uD3F4\uB354\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4");
    }
    const initEntry = entries.find(
      (e) => e.entryName.replace(/\\/g, "/") === "backend/vault_search/__init__.py"
    );
    const versionMatch = initEntry ? /__version__\s*=\s*["']([^"']+)["']/.exec(
      initEntry.getData().toString("utf8")
    ) : null;
    if (!versionMatch || versionMatch[1] !== this.manifestVersion) {
      throw new Error(
        `\uB9B4\uB9AC\uC2A4 zip\uC758 \uBC31\uC5D4\uB4DC \uBC84\uC804\uC774 \uC77C\uCE58\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4: \uAE30\uB300 ${this.manifestVersion}, \uBC1C\uACAC ${versionMatch ? versionMatch[1] : "\uC5C6\uC74C"}. ${zipUrl}`
      );
    }
    const tempRoot = path3.join(
      this.pluginDir,
      `backend.provision-${Date.now()}`
    );
    const tempBackend = path3.join(tempRoot, "backend");
    try {
      for (const entry of backendEntries) {
        const norm = entry.entryName.replace(/\\/g, "/");
        const rel = norm.slice("backend/".length);
        const dest = path3.resolve(tempBackend, rel);
        const inside = path3.relative(tempBackend, dest);
        if (path3.isAbsolute(rel) || path3.isAbsolute(inside) || /^[A-Za-z]:/.test(rel) || rel.includes(":") || inside === "" || inside === ".." || inside.startsWith(".." + path3.sep)) {
          throw new Error(
            `\uC548\uC804\uD558\uC9C0 \uC54A\uC740 zip \uD56D\uBAA9\uC774 \uAC10\uC9C0\uB418\uC5B4 \uC911\uB2E8\uD569\uB2C8\uB2E4: ${entry.entryName}`
          );
        }
        await (0, import_promises2.mkdir)(path3.dirname(dest), { recursive: true });
        await (0, import_promises2.writeFile)(dest, entry.getData());
      }
      const backup = path3.join(this.pluginDir, `backend.bak.${Date.now()}`);
      if ((0, import_fs.existsSync)(existing)) await (0, import_promises2.rename)(existing, backup);
      try {
        await (0, import_promises2.rename)(tempBackend, existing);
      } catch (error) {
        let rollbackError;
        try {
          await (0, import_promises2.rename)(backup, existing);
        } catch (e) {
          rollbackError = e;
        }
        if (rollbackError) {
          throw new Error(
            `\uBC31\uC5D4\uB4DC \uAD50\uCCB4 \uC2E4\uD328: ${error instanceof Error ? error.message : String(error)}; \uBCF5\uAD6C\uB3C4 \uC2E4\uD328 \u2014 \uBC31\uC5C5\uC744 \uC720\uC9C0\uD569\uB2C8\uB2E4: ${backup}`
          );
        }
        throw error;
      }
      const backups = await (0, import_promises2.readdir)(this.pluginDir).catch(() => []);
      for (const name of backups.filter((n) => n.startsWith("backend.bak."))) {
        await (0, import_promises2.rm)(path3.join(this.pluginDir, name), {
          recursive: true,
          force: true
        }).catch(() => void 0);
      }
    } finally {
      await (0, import_promises2.rm)(tempRoot, { recursive: true, force: true }).catch(
        () => void 0
      );
    }
    return true;
  }
  async start(lazyOverride) {
    if (this.child && this.child.exitCode === null) return;
    if (this.startPromise) return this.startPromise;
    const generation = ++this.startGeneration;
    this.startPromise = this.startInternal(lazyOverride, generation);
    try {
      await this.startPromise;
    } finally {
      this.startPromise = null;
    }
  }
  async startInternal(lazyOverride, generation) {
    this.stopping = false;
    this.setStatus({ state: "starting" });
    await (0, import_promises2.mkdir)(this.dataDir, { recursive: true });
    const providerEnvironment2 = this.getEnvironment();
    if (await this.tryAttachExisting()) return;
    await this.stopStaleRuntime();
    try {
      await this.ensureBackendProvisioned();
    } catch (error) {
      this.setStatus({
        state: "error",
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
    if (!(0, import_fs.existsSync)(path3.join(this.backendRoot, "vault_search", "__main__.py"))) {
      throw new Error(`Python backend is missing: ${this.backendRoot}`);
    }
    try {
      await this.persistServiceConfig(lazyOverride);
    } catch {
      this.setStatus({
        state: "error",
        error: "SERVICE_CONFIG_WRITE_FAILED"
      });
      throw new Error("SERVICE_CONFIG_WRITE_FAILED");
    }
    if (generation !== this.startGeneration || this.stopping) return;
    const settings = this.getSettings();
    const explicit = settings.pythonExecutable?.trim();
    const python = explicit && explicit !== "python" ? explicit : await this.resolveDefaultPython() ?? "python";
    if (generation !== this.startGeneration || this.stopping) return;
    if (settings.mcpEnabled) {
      await this.ensureMcpSdk(python);
      if (generation !== this.startGeneration || this.stopping) return;
    }
    const args = [
      "-X",
      "utf8",
      "-m",
      "vault_search",
      "serve",
      "--config",
      this.configPath,
      "--vault",
      this.vaultPath,
      "--data-dir",
      this.dataDir,
      "--parent-pid",
      String(process.pid),
      "--watch-stdin"
    ];
    const env = mergeProviderEnvironment(process.env, providerEnvironment2);
    for (const name of PROVIDER_ENV_VARS) {
      env[name] = providerEnvironment2[name] ?? "";
    }
    env.PYTHONUTF8 = "1";
    env.PYTHONPATH = this.backendRoot + (env.PYTHONPATH ? path3.delimiter + env.PYTHONPATH : "");
    env.HF_HUB_DISABLE_PROGRESS_BARS = "1";
    const child = (0, import_child_process.spawn)(python, args, {
      cwd: this.pluginDir,
      env,
      detached: false,
      shell: false,
      windowsHide: true,
      stdio: ["pipe", "pipe", "pipe"]
    });
    this.child = child;
    this.ownership = "child";
    const log = (0, import_fs.createWriteStream)(path3.join(this.dataDir, "backend.log"), {
      flags: "a"
    });
    const stdoutDecoder = new import_string_decoder.StringDecoder("utf8");
    let stdoutBuffer = "";
    child.stdout.on("data", (chunk) => {
      const text = stdoutDecoder.write(chunk);
      stdoutBuffer += text;
      let newline = stdoutBuffer.indexOf("\n");
      while (newline >= 0) {
        const line = stdoutBuffer.slice(0, newline).trim();
        stdoutBuffer = stdoutBuffer.slice(newline + 1);
        if (line) {
          log.write(this.redactLogLine(line) + "\n");
          this.handleBackendLine(line);
        }
        newline = stdoutBuffer.indexOf("\n");
      }
    });
    child.stderr.on("data", (chunk) => log.write(chunk));
    child.on("error", (error) => {
      this.setStatus({ state: "error", error: error.message });
    });
    child.on("exit", (code, signal) => {
      log.end(`
[plugin] backend exit code=${code} signal=${signal}
`);
      this.child = null;
      this.runtime = null;
      this.clearHeartbeat();
      if (!this.stopping && code !== 0) {
        this.setStatus({
          state: "error",
          error: `Backend exited: code=${code}, signal=${signal}`
        });
      } else {
        this.setStatus({ state: "stopped" });
      }
    });
  }
  async waitUntilAvailable(timeoutMs = 1e4) {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      if (this.ownership === "attached")
        await this.refreshStatus().catch(() => void 0);
      const state = this.statusValue.state;
      if (["idle", "loading_model", "ready", "ready_no_index"].includes(state))
        return this.status;
      if (state === "error")
        throw new Error(this.statusValue.error || "Backend failed");
      await new Promise((resolve4) => setTimeout(resolve4, 100));
    }
    throw new Error("Backend did not start listening");
  }
  async waitUntilReady(timeoutMs = 18e4) {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      if (this.ownership === "attached")
        await this.refreshStatus().catch(() => void 0);
      const state = this.statusValue.state;
      if (state === "ready" || state === "ready_no_index") return this.status;
      if (state === "error")
        throw new Error(this.statusValue.error || "Backend failed");
      await new Promise((resolve4) => setTimeout(resolve4, 250));
    }
    throw new Error("Backend model loading timed out");
  }
  async refreshStatus() {
    const runtime = this.runtime || await this.readRuntime();
    if (!runtime) return;
    const response = await requestBackend(
      runtime,
      "status",
      {},
      3e3
    );
    if (response.ok) {
      this.setStatus({
        ...response.data || {},
        pid: runtime.pid,
        port: runtime.port
      });
    }
  }
  async terminateProcessTree(proc, extraPid) {
    if (process.platform === "win32") {
      const pids = /* @__PURE__ */ new Set();
      if (proc.pid) pids.add(proc.pid);
      if (extraPid && extraPid > 0) pids.add(extraPid);
      for (const pid of pids) {
        await new Promise((resolve4) => {
          (0, import_child_process.execFile)(
            "taskkill.exe",
            ["/PID", String(pid), "/T", "/F"],
            { windowsHide: true, timeout: 5e3 },
            () => resolve4()
          );
        });
      }
    }
    if (proc.exitCode === null) {
      try {
        proc.kill();
      } catch {
      }
    }
  }
  async stop(preserveAttached = false) {
    this.stopping = true;
    ++this.startGeneration;
    const installer = this.runtimeInstaller;
    if (installer && installer.exitCode === null) {
      await this.terminateProcessTree(installer);
      this.runtimeInstaller = null;
    }
    const mcpInstaller = this.mcpSdkInstaller;
    if (mcpInstaller && mcpInstaller.exitCode === null) {
      await this.terminateProcessTree(mcpInstaller);
      this.mcpSdkInstaller = null;
    }
    const starting = this.startPromise;
    if (starting) await starting.catch(() => void 0);
    this.clearHeartbeat();
    const child = this.child;
    const runtime = this.runtime || await this.readRuntime();
    if (this.ownership === "attached" && preserveAttached) {
      this.runtime = null;
      this.child = null;
      this.ownership = "none";
      this.setStatus({ state: "stopped" });
      return;
    }
    if (child?.stdin.writable) child.stdin.end();
    const ownedPid = runtime?.pid ?? child?.pid;
    if (runtime) {
      try {
        await requestBackend(runtime, "shutdown", {}, 2e3);
      } catch {
      }
    }
    if (runtime && !child) {
      const deadline = Date.now() + 1e4;
      while (this.pidRunning(ownedPid) && Date.now() < deadline) {
        await new Promise((resolve4) => setTimeout(resolve4, 200));
      }
      if (this.pidRunning(ownedPid)) {
        throw new Error(`Standalone backend did not stop: PID ${ownedPid}`);
      }
    }
    if (child && child.exitCode === null) {
      const exited = await this.waitForExit(child, 5e3);
      if (!exited) {
        await this.terminateProcessTree(child, runtime?.pid);
      }
    }
    try {
      const current = await this.readRuntime();
      if (!current || current.pid === ownedPid)
        await (0, import_promises2.rm)(this.runtimePath, { force: true });
    } catch {
    }
    this.runtime = null;
    this.child = null;
    this.ownership = "none";
    this.setStatus({ state: "stopped" });
  }
  async restart() {
    await this.stop();
    await this.start(false);
    await this.waitUntilReady();
  }
  /** Push LLM provider API keys to the sidecar over authenticated loopback
   *  IPC (required when attaching to a standalone CLI daemon spawned without
   *  Obsidian secretStorage). Values are never logged or written to disk. */
  async sendLlmSecrets() {
    if (!this.runtime) return;
    const providerEnv = this.getEnvironment();
    const keys = {};
    for (const name of PROVIDER_ENV_VARS) {
      keys[name] = providerEnv[name] ?? "";
    }
    await this.call("set_llm_secrets", { keys }, 1e4);
  }
  /** Push MCP env values to the sidecar over the authenticated protocol.
   *  Values never touch disk, logs, or the spawn environment. The payload is
   *  a FULL snapshot of every enabled server (possibly with empty maps) so
   *  rotations AND deletions propagate; the sidecar replaces each listed
   *  server's stored mapping wholesale and reconnects only changed ones. */
  async sendMcpSecrets(options) {
    if (!this.getMcpSecretPayload || !this.runtime) return;
    if (!this.getSettings().mcpEnabled) return;
    const built = this.getMcpSecretPayload(options);
    if (!built) return;
    await this.call("set_mcp_secrets", built.payload, 1e4);
  }
  async call(method, params = {}, timeoutMs = 5e3) {
    let runtime = this.runtime;
    if (!runtime) runtime = await this.readRuntime();
    if (!runtime)
      throw new BackendCallError(
        "LOCAL_BACKEND_UNAVAILABLE",
        "\uB85C\uCEEC \uBC31\uC5D4\uB4DC\uAC00 \uC2E4\uD589 \uC911\uC774 \uC544\uB2D9\uB2C8\uB2E4."
      );
    let response;
    try {
      response = await requestBackend(runtime, method, params, timeoutMs);
    } catch (error) {
      if (error && typeof error === "object" && "code" in error) {
        const local = error;
        let fresh = null;
        try {
          fresh = await this.readRuntime();
        } catch {
          fresh = null;
        }
        const pidChanged = !!fresh && fresh.pid !== runtime?.pid;
        const portChanged = !!fresh && fresh.port !== runtime?.port;
        const startedAtChanged = !!fresh && fresh.started_at !== runtime?.started_at;
        const tokenChanged = !!fresh && fresh.token !== runtime?.token;
        const instanceChanged = pidChanged || portChanged || startedAtChanged || tokenChanged;
        if (fresh) {
          this.runtime = fresh;
        }
        const recoveryDetails = {
          ...typeof local.details === "object" && local.details ? local.details : {},
          pidChanged,
          portChanged,
          startedAtChanged,
          instanceChanged,
          oldPid: runtime?.pid,
          newPid: fresh?.pid ?? null,
          oldPort: runtime?.port,
          newPort: fresh?.port ?? null
        };
        throw new BackendCallError(local.code, local.message, recoveryDetails);
      }
      throw error;
    }
    if (!response.ok) {
      throw new BackendCallError(
        response.error?.code || "BACKEND_ERROR",
        response.error?.message || "Backend request failed",
        response.error?.details
      );
    }
    const data = response.data;
    if (data && typeof data === "object" && "state" in data) {
      this.setStatus({
        ...data,
        pid: runtime.pid,
        port: runtime.port
      });
    }
    return data;
  }
  async ensureStarted() {
    if (!this.child || this.child.exitCode !== null) await this.start(false);
    await this.waitUntilAvailable();
    if (this.statusValue.state === "idle") {
      await this.call("load_model", {});
    }
    await this.waitUntilReady();
  }
  /** Serializes service-config writes so concurrent settings saves can't
   *  interleave tmp-file renames (last-write-wins with always-valid JSON). */
  configWriteChain = Promise.resolve();
  /** Rewrite service-config.json from the current settings so a sidecar
   *  restart keeps hot (in-memory) model/effort changes instead of reloading
   *  a stale file. Called on every settings save. */
  persistServiceConfig(lazyOverride) {
    const write = this.configWriteChain.then(
      () => this.writeServiceConfig(lazyOverride)
    );
    this.configWriteChain = write.catch(() => void 0);
    return write;
  }
  async writeServiceConfig(lazyOverride) {
    const settings = this.getSettings();
    const { fetchedProviderModels: _fetched, ...configSettings } = settings;
    const sanitizedMcpServers = (configSettings.mcpServers || []).map(
      (server) => ({
        ...server,
        url: server.transport === "http" ? toSafeOrigin(server.url) : ""
      })
    );
    const payload = {
      vaultPath: this.vaultPath,
      dataDir: this.dataDir,
      // Resolved for MCP servers configured with cwd="plugin" (plan §6.1).
      pluginPath: this.pluginDir,
      ...configSettings,
      mcpServers: sanitizedMcpServers,
      lazyModel: lazyOverride ?? settings.loadPolicy === "first-search"
    };
    const temp = `${this.configPath}.${Date.now()}.tmp`;
    await (0, import_promises2.writeFile)(temp, JSON.stringify(payload, null, 2), "utf8");
    try {
      await (0, import_promises2.rename)(temp, this.configPath);
    } catch {
      const backup = `${this.configPath}.bak`;
      await (0, import_promises2.rm)(backup, { force: true });
      try {
        await (0, import_promises2.rename)(this.configPath, backup);
      } catch {
      }
      try {
        await (0, import_promises2.rename)(temp, this.configPath);
      } catch (error) {
        try {
          await (0, import_promises2.rename)(backup, this.configPath);
        } catch {
        }
        await (0, import_promises2.rm)(temp, { force: true });
        throw error;
      }
      await (0, import_promises2.rm)(backup, { force: true });
    }
  }
  redactLogLine(line) {
    try {
      const value = JSON.parse(line);
      if (value.data?.token) value.data.token = "<redacted>";
      return JSON.stringify(value);
    } catch {
      return line;
    }
  }
  handleBackendLine(line) {
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      return;
    }
    if (!event.event || !event.data) return;
    if (event.event === "listening") {
      const spawnedChild = this.child;
      const eventState = String(event.data.state || "loading_model") === "idle" ? "idle" : "loading_model";
      const eventPid = Number(event.data.pid);
      const eventPort = Number(event.data.port);
      const eventModelId = String(event.data.model_id || "");
      void (async () => {
        let runtime = null;
        for (let attempt = 0; attempt < 10; attempt++) {
          if (this.stopping || this.child !== spawnedChild) return;
          runtime = await this.readRuntime();
          if (runtime && runtime.token && runtime.token !== "<redacted>" && runtime.pid === eventPid) {
            break;
          }
          runtime = null;
          await new Promise((resolve4) => setTimeout(resolve4, 50));
        }
        if (this.stopping || this.child !== spawnedChild || !runtime) return;
        this.runtime = runtime;
        const patch = {
          pid: eventPid,
          port: eventPort,
          model_id: eventModelId
        };
        if (this.statusValue.state === "starting") {
          patch.state = eventState;
        }
        this.setStatus(patch);
        this.startHeartbeat();
        void this.sendLlmSecrets().catch(() => void 0);
        void this.sendMcpSecrets().catch(() => void 0);
      })();
      return;
    }
    if (event.event === "idle") {
      this.setStatus({
        ...event.data,
        state: "idle",
        pid: this.runtime?.pid,
        port: this.runtime?.port
      });
      return;
    }
    if (event.event === "ready") {
      this.setStatus({
        ...event.data,
        pid: this.runtime?.pid,
        port: this.runtime?.port
      });
      return;
    }
    if (event.event === "rebuild_progress") {
      this.setStatus({
        progress: `${Number(event.data.processed_files || 0)}/${Number(event.data.total_files || 0)} \uD30C\uC77C, ${Number(event.data.chunks || 0)} \uCCAD\uD06C`
      });
      return;
    }
    if (event.event === "rebuild_started") {
      this.setStatus({ progress: `0/${Number(event.data.files || 0)} \uD30C\uC77C` });
      return;
    }
    if (event.event === "embedding_started") {
      this.setStatus({
        progress: `${Number(event.data.chunks || 0)}\uAC1C \uCCAD\uD06C \uC784\uBCA0\uB529 \uC911`
      });
      return;
    }
    if (event.event === "embedding_finished") {
      this.setStatus({
        progress: `${Number(event.data.chunks || 0)}\uAC1C \uCCAD\uD06C \uC784\uBCA0\uB529 \uC644\uB8CC, \uAC80\uC99D \uC911`
      });
      return;
    }
    if (event.event === "rebuild_finished") {
      this.setStatus({ progress: void 0 });
      return;
    }
    if (event.event === "state" || event.event === "error") {
      this.setStatus({
        ...event.data,
        pid: this.runtime?.pid,
        port: this.runtime?.port
      });
    }
  }
  startHeartbeat() {
    this.clearHeartbeat();
    const pulse = () => {
      if (!this.runtime) return;
      void requestBackend(this.runtime, "heartbeat", {}, 2e3).catch(
        () => void 0
      );
    };
    pulse();
    this.heartbeat = setInterval(pulse, 5e3);
  }
  clearHeartbeat() {
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = null;
  }
  setStatus(status) {
    if (status.state === "stopped" || status.state === "starting") {
      this.statusValue = { ...status };
    } else {
      this.statusValue = { ...this.statusValue, ...status };
    }
    this.statusChanged(this.status);
  }
  async readRuntime() {
    try {
      return JSON.parse(
        await (0, import_promises2.readFile)(this.runtimePath, "utf8")
      );
    } catch {
      return null;
    }
  }
  /** Attach to a healthy standalone backend instead of spawning a child.
   *  A standalone daemon started by the CLI must survive plugin reloads, so it
   *  is adopted (heartbeat kept, ownership "attached") and never killed by the
   *  plugin lifecycle. */
  async tryAttachExisting() {
    const runtime = await this.readRuntime();
    if (!runtime) return false;
    if (runtime.protocol_version !== PROTOCOL_VERSION) return false;
    if (runtime.backend_version && runtime.backend_version !== this.manifestVersion)
      return false;
    if (runtime.vault_path && this.vaultPath) {
      const normalized = (value) => value.replace(/\\/g, "/").toLowerCase();
      if (normalized(runtime.vault_path) !== normalized(this.vaultPath))
        return false;
    }
    if (!this.pidRunning(runtime.pid)) return false;
    let statusData;
    try {
      const response = await requestBackend(
        runtime,
        "status",
        {},
        2e3
      );
      if (!response.ok) return false;
      statusData = response.data ?? { state: "stopped" };
    } catch {
      return false;
    }
    this.runtime = runtime;
    this.child = null;
    this.ownership = "attached";
    this.setStatus({ ...statusData, pid: runtime.pid, port: runtime.port });
    this.startHeartbeat();
    await this.sendLlmSecrets().catch(() => void 0);
    void this.sendMcpSecrets().catch(() => void 0);
    return true;
  }
  stopStaleRuntime() {
    return this.stopExistingRuntime(false);
  }
  async stopExistingRuntime(preserveAttached) {
    const runtime = await this.readRuntime();
    if (!runtime) return;
    let authentic = false;
    if (this.pidRunning(runtime.pid)) {
      try {
        const status = await requestBackend(runtime, "status", {}, 2e3);
        authentic = status.ok;
      } catch {
        authentic = false;
      }
    }
    if (runtime.owner === "standalone" && preserveAttached && authentic) return;
    if (!authentic) {
      await (0, import_promises2.rm)(this.runtimePath, { force: true }).catch(() => void 0);
      return;
    }
    try {
      await requestBackend(runtime, "shutdown", {}, 1e3);
    } catch {
    }
    const deadline = Date.now() + 1e4;
    while (this.pidRunning(runtime.pid) && Date.now() < deadline) {
      await new Promise((resolve4) => setTimeout(resolve4, 200));
    }
    if (this.pidRunning(runtime.pid)) {
      throw new Error(
        `Existing Vault Search backend did not stop: PID ${runtime.pid}`
      );
    }
    await (0, import_promises2.rm)(this.runtimePath, { force: true });
  }
  pidRunning(pid) {
    if (!Number.isInteger(pid) || pid <= 0) return false;
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  }
  waitForExit(child, timeoutMs) {
    if (child.exitCode !== null) return Promise.resolve(true);
    return new Promise((resolve4) => {
      const timer = setTimeout(() => resolve4(false), timeoutMs);
      child.once("exit", () => {
        clearTimeout(timer);
        resolve4(true);
      });
    });
  }
};
function compareDottedVersion(a, b) {
  const left = a.split(".").map((part) => Number.parseInt(part, 10) || 0);
  const right = b.split(".").map((part) => Number.parseInt(part, 10) || 0);
  const n = Math.max(left.length, right.length);
  for (let i = 0; i < n; i++) {
    const delta = (left[i] ?? 0) - (right[i] ?? 0);
    if (delta) return delta;
  }
  return 0;
}
var BackendCallError = class extends Error {
  constructor(code, message, details) {
    super(message);
    this.code = code;
    this.details = details;
  }
};

// src/mcp-server-modal.ts
var import_obsidian3 = require("obsidian");

// src/mcp-secrets.ts
var import_crypto3 = require("crypto");
function storage2(app) {
  return app.secretStorage;
}
function mcpSecretId(serverId, envName) {
  const digest = (0, import_crypto3.createHash)("sha256").update(envName, "utf8").digest("hex");
  return `vault-search-mcp-env-${serverId}-${digest.slice(0, 12)}`;
}
function getMcpSecret(app, serverId, envName) {
  try {
    const value = storage2(app)?.getSecret(mcpSecretId(serverId, envName));
    return value === null || value === void 0 || value === "" ? null : value;
  } catch {
    throw new Error(`MCP_SECRET_READ_FAILED:${serverId}:${envName}`);
  }
}
function setMcpSecret(app, serverId, envName, value) {
  const secretStorage = storage2(app);
  if (!secretStorage) {
    throw new Error(
      "\uC774 \uBC84\uC804\uC758 Obsidian\uC740 \uBCF4\uC548 \uD0A4 \uC800\uC7A5\uC18C\uB97C \uC9C0\uC6D0\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. Obsidian 1.11.4 \uC774\uC0C1\uC774 \uD544\uC694\uD569\uB2C8\uB2E4."
    );
  }
  try {
    secretStorage.setSecret(mcpSecretId(serverId, envName), value);
  } catch {
    throw new Error(`MCP_SECRET_WRITE_FAILED:${serverId}:${envName}`);
  }
}
function deleteMcpSecret(app, serverId, envName) {
  const s = storage2(app);
  if (!s) return;
  try {
    const store = s;
    if (typeof store.deleteSecret === "function") {
      store.deleteSecret(mcpSecretId(serverId, envName));
      return;
    }
    s.setSecret(mcpSecretId(serverId, envName), "");
  } catch {
    throw new Error(`MCP_SECRET_DELETE_FAILED:${serverId}:${envName}`);
  }
}
function mcpHttpUrlSecretId(serverId) {
  return `vault-search-mcp-http-url-${serverId}`;
}
function getMcpHttpUrl(app, serverId) {
  try {
    const value = storage2(app)?.getSecret(mcpHttpUrlSecretId(serverId));
    return value === null || value === void 0 || value === "" ? null : value;
  } catch {
    throw new Error(`MCP_SECRET_READ_FAILED:${serverId}:http_url`);
  }
}
function setMcpHttpUrl(app, serverId, url) {
  const secretStorage = storage2(app);
  if (!secretStorage) {
    throw new Error(
      "\uC774 \uBC84\uC804\uC758 Obsidian\uC740 \uBCF4\uC548 \uD0A4 \uC800\uC7A5\uC18C\uB97C \uC9C0\uC6D0\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. Obsidian 1.11.4 \uC774\uC0C1\uC774 \uD544\uC694\uD569\uB2C8\uB2E4."
    );
  }
  try {
    secretStorage.setSecret(mcpHttpUrlSecretId(serverId), url);
  } catch {
    throw new Error(`MCP_SECRET_WRITE_FAILED:${serverId}:http_url`);
  }
}
function deleteMcpHttpUrl(app, serverId) {
  const s = storage2(app);
  if (!s) return;
  try {
    const store = s;
    if (typeof store.deleteSecret === "function") {
      store.deleteSecret(mcpHttpUrlSecretId(serverId));
      return;
    }
    s.setSecret(mcpHttpUrlSecretId(serverId), "");
  } catch {
    throw new Error(`MCP_SECRET_DELETE_FAILED:${serverId}:http_url`);
  }
}
function hasMcpHttpUrl(app, serverId, expectedServerUrl) {
  try {
    const val = storage2(app)?.getSecret(mcpHttpUrlSecretId(serverId));
    if (!val || typeof val !== "string") return false;
    if (!isValidMigrationUrl(val)) return false;
    if (expectedServerUrl !== void 0 && expectedServerUrl !== "") {
      const expectedOrigin = toSafeOrigin(expectedServerUrl);
      const storedOrigin = toSafeOrigin(val);
      if (!expectedOrigin || !storedOrigin || expectedOrigin !== storedOrigin) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}
function hasMcpEnvSecret(app, serverId, envName) {
  try {
    const val = storage2(app)?.getSecret(mcpSecretId(serverId, envName));
    return val !== null && val !== void 0 && val !== "";
  } catch {
    return false;
  }
}
function deleteServerSecrets(app, server) {
  for (const name of server.envNames || []) {
    deleteMcpSecret(app, server.id, name);
  }
  deleteMcpHttpUrl(app, server.id);
}
function buildMcpSecretPayload(app, servers, options) {
  const payloadServers = {};
  const payloadHttpUrls = {};
  const summaryServers = {};
  const summaryHttpUrls = {};
  const skipped = [];
  for (const server of servers) {
    if (!server.enabled) continue;
    if (server.transport === "http") {
      let url = null;
      try {
        url = getMcpHttpUrl(app, server.id);
      } catch {
        if (options?.strict) {
          throw new Error(`MCP_SECRET_PAYLOAD_READ_FAILED:${server.id}`);
        }
        payloadHttpUrls[server.id] = "";
        summaryHttpUrls[server.id] = false;
        skipped.push({ serverId: server.id, reason: "storage-read-error" });
        continue;
      }
      if (url === null || url === "") {
        const tempPayload2 = {
          servers: { ...payloadServers },
          http_urls: { ...payloadHttpUrls, [server.id]: "" }
        };
        if (Buffer.byteLength(JSON.stringify(tempPayload2), "utf8") > MCP_SECRET_PAYLOAD_LIMIT_BYTES) {
          if (options?.strict) {
            throw new Error(`MCP_SECRET_PAYLOAD_BUDGET_EXCEEDED:${server.id}`);
          }
          summaryHttpUrls[server.id] = false;
          skipped.push({
            serverId: server.id,
            reason: "payload-budget-exceeded"
          });
          continue;
        }
        payloadHttpUrls[server.id] = "";
        summaryHttpUrls[server.id] = false;
        continue;
      }
      if (url.length > MAX_MCP_URL_CHARS) {
        if (options?.strict) {
          throw new Error(`MCP_SECRET_PAYLOAD_URL_TOO_LARGE:${server.id}`);
        }
        payloadHttpUrls[server.id] = "";
        summaryHttpUrls[server.id] = false;
        skipped.push({ serverId: server.id, reason: "url-too-large" });
        continue;
      }
      if (!isValidMigrationUrl(url)) {
        if (options?.strict) {
          throw new Error(`MCP_SECRET_PAYLOAD_INVALID_URL:${server.id}`);
        }
        payloadHttpUrls[server.id] = "";
        summaryHttpUrls[server.id] = false;
        skipped.push({ serverId: server.id, reason: "invalid-url" });
        continue;
      }
      const serverOrigin = toSafeOrigin(server.url || "");
      const storedOrigin = toSafeOrigin(url);
      if (!serverOrigin || !storedOrigin || serverOrigin !== storedOrigin) {
        if (options?.strict) {
          throw new Error(`MCP_SECRET_PAYLOAD_ORIGIN_MISMATCH:${server.id}`);
        }
        payloadHttpUrls[server.id] = "";
        summaryHttpUrls[server.id] = false;
        skipped.push({ serverId: server.id, reason: "origin-mismatch" });
        continue;
      }
      const tempPayload = {
        servers: { ...payloadServers },
        http_urls: { ...payloadHttpUrls, [server.id]: url }
      };
      if (Buffer.byteLength(JSON.stringify(tempPayload), "utf8") > MCP_SECRET_PAYLOAD_LIMIT_BYTES) {
        if (options?.strict) {
          throw new Error(`MCP_SECRET_PAYLOAD_BUDGET_EXCEEDED:${server.id}`);
        }
        payloadHttpUrls[server.id] = "";
        summaryHttpUrls[server.id] = false;
        skipped.push({
          serverId: server.id,
          reason: "payload-budget-exceeded"
        });
        continue;
      }
      payloadHttpUrls[server.id] = url;
      summaryHttpUrls[server.id] = true;
    } else {
      const values = {};
      for (const envName of server.envNames || []) {
        if (!envName || envName.length > MCP_SECRET_NAME_MAX) {
          skipped.push({ serverId: server.id, envName, reason: "invalid-name" });
          continue;
        }
        let value = null;
        try {
          value = getMcpSecret(app, server.id, envName);
        } catch {
          if (options?.strict) {
            throw new Error(
              `MCP_SECRET_PAYLOAD_READ_FAILED: \uC11C\uBC84(${server.id}) \uD658\uACBD \uBCC0\uC218(${envName}) \uBE44\uBC00 \uC870\uD68C \uC2E4\uD328`
            );
          }
          skipped.push({
            serverId: server.id,
            envName,
            reason: "storage-read-error"
          });
          continue;
        }
        if (value === null || value === "") continue;
        if (value.length > MCP_SECRET_VALUE_MAX) {
          skipped.push({
            serverId: server.id,
            envName,
            reason: "value-too-large"
          });
          continue;
        }
        const tempValues = { ...values, [envName]: value };
        const tempPayload = {
          servers: { ...payloadServers, [server.id]: tempValues },
          http_urls: { ...payloadHttpUrls }
        };
        if (Buffer.byteLength(JSON.stringify(tempPayload), "utf8") > MCP_SECRET_PAYLOAD_LIMIT_BYTES) {
          if (options?.strict) {
            throw new Error(`MCP_SECRET_PAYLOAD_BUDGET_EXCEEDED:${server.id}`);
          }
          skipped.push({
            serverId: server.id,
            envName,
            reason: "payload-budget-exceeded"
          });
          continue;
        }
        values[envName] = value;
      }
      payloadServers[server.id] = values;
      summaryServers[server.id] = Object.keys(values).sort();
    }
  }
  return {
    payload: { servers: payloadServers, http_urls: payloadHttpUrls },
    summary: { servers: summaryServers, http_urls: summaryHttpUrls },
    skipped
  };
}
function isValidMigrationUrl(rawUrl) {
  if (!rawUrl || rawUrl.length > MAX_MCP_URL_CHARS) return false;
  for (let i = 0; i < rawUrl.length; i++) {
    const code = rawUrl.charCodeAt(i);
    if (code <= 32 || code === 127) return false;
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    if (!parsed.hostname) return false;
    return true;
  } catch {
    return false;
  }
}
function migrateMcpHttpUrls(app, settings) {
  if (settings.mcpHttpUrlsMigrated === true) {
    return { migratedCount: 0, failedServers: [], changed: false };
  }
  let migratedCount = 0;
  let changed = false;
  const failedServers = [];
  for (const server of settings.mcpServers || []) {
    if (server.transport !== "http") continue;
    const rawUrl = server.url || "";
    if (!rawUrl) continue;
    if (!isValidMigrationUrl(rawUrl)) {
      server.enabled = false;
      failedServers.push({ id: server.id, name: server.name || server.id });
      changed = true;
      continue;
    }
    const safeOrigin = toSafeOrigin(rawUrl);
    if (!safeOrigin) {
      server.enabled = false;
      failedServers.push({ id: server.id, name: server.name || server.id });
      changed = true;
      continue;
    }
    let storedUrl = null;
    try {
      storedUrl = getMcpHttpUrl(app, server.id);
    } catch {
      server.enabled = false;
      failedServers.push({ id: server.id, name: server.name || server.id });
      changed = true;
      continue;
    }
    if (!storedUrl) {
      try {
        setMcpHttpUrl(app, server.id, rawUrl);
        const verified = getMcpHttpUrl(app, server.id);
        if (verified === rawUrl) {
          server.url = safeOrigin;
          migratedCount++;
          changed = true;
        } else {
          throw new Error("Secret storage verification failed");
        }
      } catch {
        server.enabled = false;
        try {
          deleteMcpHttpUrl(app, server.id);
        } catch {
        }
        failedServers.push({ id: server.id, name: server.name || server.id });
        changed = true;
      }
    } else {
      const storedOrigin = toSafeOrigin(storedUrl);
      if (rawUrl === safeOrigin) {
        if (!isValidMigrationUrl(storedUrl) || !storedOrigin || storedOrigin !== safeOrigin) {
          server.enabled = false;
          try {
            deleteMcpHttpUrl(app, server.id);
            const verifiedDeleted = getMcpHttpUrl(app, server.id);
            if (verifiedDeleted !== null) {
              console.warn(
                `[vault-search] Stale MCP secret deletion not confirmed for server ${server.id} (MCP_SECRET_DELETE_UNCONFIRMED)`
              );
            }
          } catch {
            console.warn(
              `[vault-search] Stale MCP secret deletion error for server ${server.id} (MCP_SECRET_DELETE_FAILED)`
            );
          }
          failedServers.push({ id: server.id, name: server.name || server.id });
          changed = true;
          continue;
        }
        if (server.url !== safeOrigin) {
          server.url = safeOrigin;
          changed = true;
        }
        migratedCount++;
      } else if (storedUrl === rawUrl) {
        server.url = safeOrigin;
        migratedCount++;
        changed = true;
      } else {
        try {
          setMcpHttpUrl(app, server.id, rawUrl);
          const verified = getMcpHttpUrl(app, server.id);
          if (verified === rawUrl) {
            server.url = safeOrigin;
            migratedCount++;
            changed = true;
          } else {
            throw new Error("Secret storage verification failed");
          }
        } catch {
          server.enabled = false;
          failedServers.push({ id: server.id, name: server.name || server.id });
          changed = true;
        }
      }
    }
  }
  if (failedServers.length === 0) {
    settings.mcpHttpUrlsMigrated = true;
    changed = true;
  }
  return { migratedCount, failedServers, changed };
}

// src/settings.ts
var ALL_KEYS = [
  "chunkChars",
  "chunkOverlap",
  "chunkingStrategy"
];
var VECTOR_KEYS = [
  "modelProfile",
  "modelId",
  "device",
  "engine",
  "queryPrefix",
  "documentPrefix",
  "normalizeEmbeddings"
];
var SCOPE_KEYS = [
  "includeGlobs",
  "excludeGlobs"
];
var RESTART_KEYS = [
  "pythonExecutable",
  "modelIdleTimeoutSeconds",
  // MCP/skills lifecycle lives in the sidecar; structural changes need a
  // restart so sessions and registries rebuild cleanly.
  "mcpEnabled",
  "mcpServers",
  "skillsEnabled",
  "skillRoots",
  "enabledSkills"
];
var HOT_KEYS = [
  "bm25TopK",
  "vectorTopK",
  "finalTopK",
  "rrfK",
  "maxChunksPerFile",
  "titleRrfWeight",
  "prefixFallback",
  "wikiFolders",
  "answerProvider",
  "answerModel",
  "answerReasoningEffort",
  "favoriteAnswerModels",
  "answerMaxContextChars",
  "answerMaxOutputTokens",
  "answerTimeoutSeconds",
  "answerDeepMaxTurns",
  "answerDeepMaxToolCallsPerTurn",
  // Project rules ride the hot config path (system-instruction section).
  "answerProjectRules",
  "answerProjectRulesSource"
];
function equal(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}
function defaultLoadPolicy(engine) {
  return engine === "onnx" ? "first-search" : "vault-open";
}
function settingsImpact(current, next) {
  if (ALL_KEYS.some((key) => !equal(current[key], next[key]))) return "all";
  const providerChangedForOnnx = (current.engine === "onnx" || next.engine === "onnx") && !equal(current.provider, next.provider);
  if (VECTOR_KEYS.some((key) => !equal(current[key], next[key])) || providerChangedForOnnx)
    return "vectors";
  if (RESTART_KEYS.some((key) => !equal(current[key], next[key])))
    return "restart";
  if (SCOPE_KEYS.some((key) => !equal(current[key], next[key]))) return "scope";
  if (HOT_KEYS.some((key) => !equal(current[key], next[key]))) return "hot";
  return equal(current, next) ? "none" : "hot";
}
function cloneSettings(settings) {
  return {
    ...settings,
    includeGlobs: [...settings.includeGlobs],
    excludeGlobs: [...settings.excludeGlobs],
    wikiFolders: [...settings.wikiFolders],
    favoriteAnswerModels: (settings.favoriteAnswerModels || []).map(
      (favorite) => ({ ...favorite })
    ),
    // Nested agent-extension structures must never alias the source object:
    // draft edits would otherwise mutate saved settings in place.
    mcpServers: (settings.mcpServers || []).map((server) => ({
      ...server,
      args: [...server.args],
      envNames: [...server.envNames],
      toolPolicies: { ...server.toolPolicies }
    })),
    skillRoots: (settings.skillRoots || []).map((root) => ({ ...root })),
    enabledSkills: [...settings.enabledSkills || []],
    mcpHttpUrlsMigrated: settings.mcpHttpUrlsMigrated
  };
}
function hotConfig(settings) {
  return {
    bm25TopK: settings.bm25TopK,
    vectorTopK: settings.vectorTopK,
    finalTopK: settings.finalTopK,
    rrfK: settings.rrfK,
    maxChunksPerFile: settings.maxChunksPerFile,
    titleRrfWeight: settings.titleRrfWeight,
    prefixFallback: settings.prefixFallback,
    includeGlobs: settings.includeGlobs,
    excludeGlobs: settings.excludeGlobs,
    wikiFolders: settings.wikiFolders,
    answerProvider: settings.answerProvider,
    answerModel: settings.answerModel,
    answerReasoningEffort: settings.answerReasoningEffort,
    answerMaxContextChars: settings.answerMaxContextChars,
    answerMaxOutputTokens: settings.answerMaxOutputTokens,
    answerTimeoutSeconds: settings.answerTimeoutSeconds,
    answerDeepMaxTurns: settings.answerDeepMaxTurns,
    answerDeepMaxToolCallsPerTurn: settings.answerDeepMaxToolCallsPerTurn,
    answerProjectRules: settings.answerProjectRules
  };
}
var SETTINGS_VERSION = 3;
var LEGACY_DEFAULT_TOP = { bm25TopK: 30, vectorTopK: 30, finalTopK: 20 };
function migrateSettings(settings) {
  let changed = false;
  if ((settings.settingsVersion ?? 0) < 3) {
    settings.answerProjectRules = settings.answerProjectRules ?? "";
    settings.answerProjectRulesSource = settings.answerProjectRulesSource ?? "custom";
    settings.mcpEnabled = settings.mcpEnabled ?? false;
    settings.mcpServers = Array.isArray(settings.mcpServers) ? settings.mcpServers : [];
    settings.skillsEnabled = settings.skillsEnabled ?? false;
    settings.skillRoots = Array.isArray(settings.skillRoots) ? settings.skillRoots : [];
    settings.enabledSkills = Array.isArray(settings.enabledSkills) ? settings.enabledSkills : [];
    changed = true;
  }
  if ((settings.settingsVersion ?? 0) >= SETTINGS_VERSION) return changed;
  const top = {
    bm25TopK: settings.bm25TopK,
    vectorTopK: settings.vectorTopK,
    finalTopK: settings.finalTopK
  };
  const untouched = top.bm25TopK === LEGACY_DEFAULT_TOP.bm25TopK && top.vectorTopK === LEGACY_DEFAULT_TOP.vectorTopK && top.finalTopK === LEGACY_DEFAULT_TOP.finalTopK;
  if (untouched) {
    settings.bm25TopK = 80;
    settings.vectorTopK = 80;
    settings.finalTopK = 40;
    changed = true;
  }
  if (settings.modelIdleTimeoutSeconds === 0) {
    settings.modelIdleTimeoutSeconds = 300;
    changed = true;
  }
  settings.settingsVersion = SETTINGS_VERSION;
  return changed;
}
function isAutoPython(value) {
  const trimmed = (value || "").trim();
  return trimmed === "" || trimmed === "python";
}

// src/mcp-transaction-coordinator.ts
function sanitizeSecretMessage(message, context) {
  if (!message) return "";
  let sanitized = message;
  sanitized = sanitized.replace(/https?:\/\/[^\s"'`<>]+/g, (rawUrl) => {
    try {
      const parsed = new URL(rawUrl);
      const port = parsed.port ? `:${parsed.port}` : "";
      return `${parsed.protocol}//${parsed.hostname}${port}`;
    } catch {
      return "[redacted-url]";
    }
  });
  const candidates = [];
  const addCandidate = (val) => {
    if (typeof val === "string") {
      const trimmed = val.trim();
      if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
        try {
          const parsed = new URL(trimmed);
          if (parsed.password && parsed.password.length >= 4) {
            candidates.push(parsed.password);
          }
          if (parsed.username && parsed.username.length >= 4) {
            candidates.push(parsed.username);
          }
          for (const paramVal of parsed.searchParams.values()) {
            if (paramVal && paramVal.length >= 4) {
              candidates.push(paramVal);
            }
          }
        } catch {
        }
      } else if (trimmed.length >= 4) {
        candidates.push(trimmed);
      }
    }
  };
  if (Array.isArray(context)) {
    for (const v of context) addCandidate(v);
  } else if (context?.redactValues) {
    for (const v of context.redactValues) addCandidate(v);
  }
  candidates.sort((a, b) => b.length - a.length);
  for (const cand of candidates) {
    const escaped = cand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    sanitized = sanitized.replace(new RegExp(escaped, "g"), "[redacted-secret]");
  }
  return sanitized;
}
function restoreSingleEnvSecretWithVerification(app, serverId, name, val) {
  try {
    if (val === null || val === "") {
      try {
        deleteMcpSecret(app, serverId, name);
      } catch {
        throw new Error(
          `MCP_SECRET_RESTORE_FAILED: \uC11C\uBC84(${serverId}) \uD658\uACBD \uBCC0\uC218(${name}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uB864\uBC31 \uC0AD\uC81C\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
        );
      }
      let readBack = null;
      try {
        readBack = getMcpSecret(app, serverId, name);
      } catch {
        throw new Error(
          `MCP_SECRET_RESTORE_FAILED: \uC11C\uBC84(${serverId}) \uD658\uACBD \uBCC0\uC218(${name}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uB864\uBC31 \uC0AD\uC81C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
        );
      }
      if (readBack !== null) {
        throw new Error(
          `MCP_SECRET_RESTORE_FAILED: \uC11C\uBC84(${serverId}) \uD658\uACBD \uBCC0\uC218(${name}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uB864\uBC31 \uC0AD\uC81C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
        );
      }
    } else {
      try {
        setMcpSecret(app, serverId, name, val);
      } catch {
        throw new Error(
          `MCP_SECRET_RESTORE_FAILED: \uC11C\uBC84(${serverId}) \uD658\uACBD \uBCC0\uC218(${name}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uB864\uBC31 \uC800\uC7A5\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
        );
      }
      let readBack = null;
      try {
        readBack = getMcpSecret(app, serverId, name);
      } catch {
        throw new Error(
          `MCP_SECRET_RESTORE_FAILED: \uC11C\uBC84(${serverId}) \uD658\uACBD \uBCC0\uC218(${name}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uB864\uBC31 \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
        );
      }
      if (readBack !== val) {
        throw new Error(
          `MCP_SECRET_RESTORE_FAILED: \uC11C\uBC84(${serverId}) \uD658\uACBD \uBCC0\uC218(${name}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uB864\uBC31 \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
        );
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("MCP_SECRET_RESTORE_FAILED:")) {
      throw err;
    }
    throw new Error(
      `MCP_SECRET_RESTORE_FAILED: \uC11C\uBC84(${serverId}) \uD658\uACBD \uBCC0\uC218(${name}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uB864\uBC31\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
    );
  }
}
function restoreSingleHttpUrlWithVerification(app, serverId, httpUrl) {
  try {
    if (httpUrl === null || httpUrl === "") {
      try {
        deleteMcpHttpUrl(app, serverId);
      } catch {
        throw new Error(
          `MCP_SECRET_RESTORE_FAILED: \uC11C\uBC84(${serverId}) \uC6D0\uACA9 URL \uBCF4\uC548 \uC800\uC7A5\uC18C \uB864\uBC31 \uC0AD\uC81C\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
        );
      }
      let readBack = null;
      try {
        readBack = getMcpHttpUrl(app, serverId);
      } catch {
        throw new Error(
          `MCP_SECRET_RESTORE_FAILED: \uC11C\uBC84(${serverId}) \uC6D0\uACA9 URL \uBCF4\uC548 \uC800\uC7A5\uC18C \uB864\uBC31 \uC0AD\uC81C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
        );
      }
      if (readBack !== null) {
        throw new Error(
          `MCP_SECRET_RESTORE_FAILED: \uC11C\uBC84(${serverId}) \uC6D0\uACA9 URL \uBCF4\uC548 \uC800\uC7A5\uC18C \uB864\uBC31 \uC0AD\uC81C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
        );
      }
    } else {
      try {
        setMcpHttpUrl(app, serverId, httpUrl);
      } catch {
        throw new Error(
          `MCP_SECRET_RESTORE_FAILED: \uC11C\uBC84(${serverId}) \uC6D0\uACA9 URL \uBCF4\uC548 \uC800\uC7A5\uC18C \uB864\uBC31 \uC800\uC7A5\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
        );
      }
      let readBack = null;
      try {
        readBack = getMcpHttpUrl(app, serverId);
      } catch {
        throw new Error(
          `MCP_SECRET_RESTORE_FAILED: \uC11C\uBC84(${serverId}) \uC6D0\uACA9 URL \uBCF4\uC548 \uC800\uC7A5\uC18C \uB864\uBC31 \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
        );
      }
      if (readBack !== httpUrl) {
        throw new Error(
          `MCP_SECRET_RESTORE_FAILED: \uC11C\uBC84(${serverId}) \uC6D0\uACA9 URL \uBCF4\uC548 \uC800\uC7A5\uC18C \uB864\uBC31 \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
        );
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("MCP_SECRET_RESTORE_FAILED:")) {
      throw err;
    }
    throw new Error(
      `MCP_SECRET_RESTORE_FAILED: \uC11C\uBC84(${serverId}) \uC6D0\uACA9 URL \uBCF4\uC548 \uC800\uC7A5\uC18C \uB864\uBC31\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
    );
  }
}
function cloneMcpServers(servers) {
  return (servers || []).map((server) => ({
    ...server,
    args: [...server.args || []],
    envNames: [...server.envNames || []],
    toolPolicies: { ...server.toolPolicies || {} }
  }));
}
var McpTransactionCoordinator = class {
  constructor(owner) {
    this.owner = owner;
  }
  setDraftMcpServers(servers) {
    if (typeof this.owner.restoreMcpServersInPlace === "function") {
      this.owner.restoreMcpServersInPlace(servers);
    } else {
      this.owner.draftSettings.mcpServers = servers;
    }
  }
  restoreDraftMcpServers(servers, fullBackup) {
    if (typeof this.owner.restoreMcpServersInPlace === "function") {
      this.owner.restoreMcpServersInPlace(servers);
    } else if (typeof this.owner.restoreDraftInPlace === "function") {
      const merged = cloneSettings(this.owner.draftSettings);
      merged.mcpServers = cloneMcpServers(servers);
      this.owner.restoreDraftInPlace(merged);
    } else {
      this.owner.draftSettings.mcpServers = cloneMcpServers(servers);
    }
  }
  async applyStructuralSettings() {
    if (typeof this.owner.applyDraftSettingsUnlocked === "function") {
      await this.owner.applyDraftSettingsUnlocked();
    } else {
      await this.owner.applyDraftSettings({ unlocked: true });
    }
  }
  /** Save an MCP server's structural settings and staged secrets in an atomic
   *  transaction. If secret storage write, settings application (including
   *  sidecar restart), or live secret handoff fails, all storage and running
   *  state is rolled back to the pre-transaction snapshot. */
  async saveServer(savedWorking, staged) {
    if (typeof this.owner.withTransactionLock === "function") {
      return this.owner.withTransactionLock(
        () => this.saveServerInternal(savedWorking, staged)
      );
    }
    return this.saveServerInternal(savedWorking, staged);
  }
  async saveServerInternal(savedWorking, staged) {
    this.owner.cancelPendingDraftApply?.();
    let previousMcpServers;
    let previousDraft;
    let secretSnapshot;
    let redactionCandidates = [];
    let allEnvKeys = /* @__PURE__ */ new Set();
    const isNewServer = !(this.owner.draftSettings.mcpServers || []).some(
      (s) => s.id === savedWorking.id
    );
    try {
      previousMcpServers = cloneMcpServers(
        this.owner.draftSettings.mcpServers || []
      );
      previousDraft = cloneSettings(this.owner.draftSettings);
      secretSnapshot = {
        env: {},
        httpUrl: getMcpHttpUrl(this.owner.app, savedWorking.id)
      };
      const previousServer = previousMcpServers.find(
        (s) => s.id === savedWorking.id
      );
      allEnvKeys = /* @__PURE__ */ new Set([
        ...previousServer?.envNames || [],
        ...savedWorking.envNames,
        ...Object.keys(staged.envValues),
        ...staged.removedEnvNames
      ]);
      for (const envName of allEnvKeys) {
        secretSnapshot.env[envName] = getMcpSecret(
          this.owner.app,
          savedWorking.id,
          envName
        );
      }
      redactionCandidates = [
        staged.httpUrl,
        secretSnapshot.httpUrl,
        ...Object.values(staged.envValues),
        ...Object.values(secretSnapshot.env)
      ].filter((v) => Boolean(v));
    } catch {
      throw new Error(
        `MCP_SECRET_SNAPSHOT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uC2A4\uB0C5\uC0F7 \uC77D\uAE30\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
      );
    }
    let structuralApplySucceeded = false;
    try {
      try {
        if (savedWorking.transport === "stdio") {
          try {
            deleteMcpHttpUrl(this.owner.app, savedWorking.id);
          } catch {
            throw new Error(
              `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uC6D0\uACA9 URL \uBCF4\uC548 \uC800\uC7A5\uC18C \uC0AD\uC81C\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
            );
          }
          let verifiedUrl = null;
          try {
            verifiedUrl = getMcpHttpUrl(this.owner.app, savedWorking.id);
          } catch {
            throw new Error(
              `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uC6D0\uACA9 URL \uBCF4\uC548 \uC800\uC7A5\uC18C \uC0AD\uC81C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
            );
          }
          if (verifiedUrl !== null) {
            throw new Error(
              `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uC6D0\uACA9 URL \uBCF4\uC548 \uC800\uC7A5\uC18C \uC0AD\uC81C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
            );
          }
          for (const [name, val] of Object.entries(staged.envValues)) {
            try {
              setMcpSecret(this.owner.app, savedWorking.id, name, val);
            } catch {
              throw new Error(
                `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uD658\uACBD \uBCC0\uC218(${name}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uC800\uC7A5\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
              );
            }
            let readBack = null;
            try {
              readBack = getMcpSecret(this.owner.app, savedWorking.id, name);
            } catch {
              throw new Error(
                `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uD658\uACBD \uBCC0\uC218(${name}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
              );
            }
            if (readBack !== val) {
              throw new Error(
                `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uD658\uACBD \uBCC0\uC218(${name}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
              );
            }
          }
          for (const name of staged.removedEnvNames) {
            try {
              deleteMcpSecret(this.owner.app, savedWorking.id, name);
            } catch {
              throw new Error(
                `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uD658\uACBD \uBCC0\uC218(${name}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uC0AD\uC81C\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
              );
            }
            let readBack = null;
            try {
              readBack = getMcpSecret(this.owner.app, savedWorking.id, name);
            } catch {
              throw new Error(
                `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uD658\uACBD \uBCC0\uC218(${name}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uC0AD\uC81C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
              );
            }
            if (readBack !== null) {
              throw new Error(
                `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uD658\uACBD \uBCC0\uC218(${name}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uC0AD\uC81C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
              );
            }
          }
        } else {
          for (const name of allEnvKeys) {
            try {
              deleteMcpSecret(this.owner.app, savedWorking.id, name);
            } catch {
              throw new Error(
                `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uD658\uACBD \uBCC0\uC218(${name}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uC0AD\uC81C\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
              );
            }
            let readBack = null;
            try {
              readBack = getMcpSecret(this.owner.app, savedWorking.id, name);
            } catch {
              throw new Error(
                `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uD658\uACBD \uBCC0\uC218(${name}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uC0AD\uC81C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
              );
            }
            if (readBack !== null) {
              throw new Error(
                `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uD658\uACBD \uBCC0\uC218(${name}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uC0AD\uC81C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
              );
            }
          }
          if (staged.httpUrl !== void 0) {
            if (staged.httpUrl === null || staged.httpUrl === "") {
              try {
                deleteMcpHttpUrl(this.owner.app, savedWorking.id);
              } catch {
                throw new Error(
                  `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uC6D0\uACA9 URL \uBCF4\uC548 \uC800\uC7A5\uC18C \uC0AD\uC81C\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
                );
              }
              let verified = null;
              try {
                verified = getMcpHttpUrl(this.owner.app, savedWorking.id);
              } catch {
                throw new Error(
                  `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uC6D0\uACA9 URL \uBCF4\uC548 \uC800\uC7A5\uC18C \uC0AD\uC81C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
                );
              }
              if (verified !== null) {
                throw new Error(
                  `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uC6D0\uACA9 URL \uBCF4\uC548 \uC800\uC7A5\uC18C \uC0AD\uC81C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
                );
              }
            } else {
              try {
                setMcpHttpUrl(this.owner.app, savedWorking.id, staged.httpUrl);
              } catch {
                throw new Error(
                  `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uC6D0\uACA9 URL \uBCF4\uC548 \uC800\uC7A5\uC18C \uC800\uC7A5\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
                );
              }
              let readBack = null;
              try {
                readBack = getMcpHttpUrl(this.owner.app, savedWorking.id);
              } catch {
                throw new Error(
                  `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uC6D0\uACA9 URL \uBCF4\uC548 \uC800\uC7A5\uC18C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
                );
              }
              if (readBack !== staged.httpUrl) {
                throw new Error(
                  `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uC6D0\uACA9 URL \uBCF4\uC548 \uC800\uC7A5\uC18C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
                );
              }
            }
          }
        }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith("MCP_SECRET_COMMIT_FAILED:")) {
          throw err;
        }
        throw new Error(
          `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${savedWorking.id}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uBC18\uC601\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
        );
      }
      const servers = [...this.owner.draftSettings.mcpServers || []];
      const index = servers.findIndex(
        (server) => server.id === savedWorking.id
      );
      if (index >= 0) servers[index] = savedWorking;
      else servers.push(savedWorking);
      this.setDraftMcpServers(servers);
      await this.applyStructuralSettings();
      structuralApplySucceeded = true;
      if (this.owner.backend.status.state !== "stopped") {
        await this.owner.backend.sendMcpSecrets({ strict: true });
      }
    } catch (origError) {
      const rollbackErrors = [];
      let secretRestoreFailed = false;
      this.owner.cancelPendingDraftApply?.();
      for (const [name, val] of Object.entries(secretSnapshot.env)) {
        try {
          restoreSingleEnvSecretWithVerification(
            this.owner.app,
            savedWorking.id,
            name,
            val
          );
        } catch (err) {
          secretRestoreFailed = true;
          rollbackErrors.push(
            sanitizeSecretMessage(
              err instanceof Error ? err.message : String(err),
              redactionCandidates
            )
          );
        }
      }
      try {
        restoreSingleHttpUrlWithVerification(
          this.owner.app,
          savedWorking.id,
          secretSnapshot.httpUrl
        );
      } catch (err) {
        secretRestoreFailed = true;
        rollbackErrors.push(
          sanitizeSecretMessage(
            err instanceof Error ? err.message : String(err),
            redactionCandidates
          )
        );
      }
      const restoredServers = cloneMcpServers(previousMcpServers);
      if (secretRestoreFailed) {
        const idx = restoredServers.findIndex((s) => s.id === savedWorking.id);
        if (idx >= 0) {
          restoredServers[idx] = { ...restoredServers[idx], enabled: false };
        } else {
          const recoveryServer = {
            id: savedWorking.id,
            name: savedWorking.name || savedWorking.id,
            transport: savedWorking.transport,
            command: savedWorking.command || "",
            args: savedWorking.args ? [...savedWorking.args] : [],
            cwd: savedWorking.cwd || "vault",
            url: savedWorking.url ? toSafeOrigin(savedWorking.url) : "",
            envNames: savedWorking.envNames ? [...savedWorking.envNames] : [],
            toolPolicies: savedWorking.toolPolicies ? { ...savedWorking.toolPolicies } : {},
            enabled: false
          };
          restoredServers.push(recoveryServer);
        }
        rollbackErrors.push(`MCP_SERVER_RECOVERY_DISABLED: ${savedWorking.id}`);
      }
      try {
        this.restoreDraftMcpServers(restoredServers, previousDraft);
      } catch (err) {
        rollbackErrors.push(
          sanitizeSecretMessage(
            err instanceof Error ? err.message : String(err),
            redactionCandidates
          )
        );
      }
      let structuralRollbackSucceeded = false;
      try {
        await this.applyStructuralSettings();
        structuralRollbackSucceeded = true;
      } catch (err) {
        structuralRollbackSucceeded = false;
        rollbackErrors.push(
          sanitizeSecretMessage(
            err instanceof Error ? err.message : String(err),
            redactionCandidates
          )
        );
      }
      if (structuralRollbackSucceeded && this.owner.backend.status.state !== "stopped") {
        try {
          await this.owner.backend.sendMcpSecrets({ strict: true });
        } catch (err) {
          rollbackErrors.push(
            sanitizeSecretMessage(
              err instanceof Error ? err.message : String(err),
              redactionCandidates
            )
          );
        }
      }
      const origMessage = sanitizeSecretMessage(
        origError instanceof Error ? origError.message : String(origError),
        redactionCandidates
      );
      if (rollbackErrors.length > 0) {
        const rollbackMessage = rollbackErrors.join("; ");
        throw new Error(
          `MCP_TRANSACTION_FAILED: ${origMessage}; MCP_ROLLBACK_FAILED: ${rollbackMessage}`
        );
      }
      throw new Error(origMessage);
    }
    try {
      this.owner.settingTab?.display();
    } catch {
    }
  }
  /** Delete an MCP server in an atomic transaction: purges its secrets,
   *  updates draft settings, re-applies settings to rebuild/restart the sidecar,
   *  and verifies the removal. */
  async deleteServer(serverId) {
    if (typeof this.owner.withTransactionLock === "function") {
      return this.owner.withTransactionLock(
        () => this.deleteServerInternal(serverId)
      );
    }
    return this.deleteServerInternal(serverId);
  }
  async deleteServerInternal(serverId) {
    this.owner.cancelPendingDraftApply?.();
    let previousMcpServers;
    let previousDraft;
    let server;
    let secretSnapshot;
    let redactionCandidates = [];
    try {
      previousMcpServers = cloneMcpServers(
        this.owner.draftSettings.mcpServers || []
      );
      previousDraft = cloneSettings(this.owner.draftSettings);
      server = previousMcpServers.find((entry) => entry.id === serverId);
      if (!server) return;
      secretSnapshot = {
        env: {},
        httpUrl: getMcpHttpUrl(this.owner.app, server.id)
      };
      for (const envName of server.envNames || []) {
        secretSnapshot.env[envName] = getMcpSecret(
          this.owner.app,
          server.id,
          envName
        );
      }
      redactionCandidates = [
        secretSnapshot.httpUrl,
        ...Object.values(secretSnapshot.env)
      ].filter((v) => Boolean(v));
    } catch {
      throw new Error(
        `MCP_SECRET_SNAPSHOT_FAILED: \uC11C\uBC84(${serverId}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uC2A4\uB0C5\uC0F7 \uC77D\uAE30\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
      );
    }
    let structuralApplySucceeded = false;
    try {
      try {
        try {
          deleteServerSecrets(this.owner.app, server);
        } catch {
          throw new Error(
            `MCP_SECRET_DELETE_FAILED: \uC11C\uBC84(${server.id}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uC0AD\uC81C\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
          );
        }
        let readBackUrl = null;
        try {
          readBackUrl = getMcpHttpUrl(this.owner.app, server.id);
        } catch {
          throw new Error(
            `MCP_SECRET_DELETE_FAILED: \uC11C\uBC84(${server.id}) \uC6D0\uACA9 URL \uBCF4\uC548 \uC800\uC7A5\uC18C \uC0AD\uC81C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
          );
        }
        if (readBackUrl !== null) {
          throw new Error(
            `MCP_SECRET_DELETE_FAILED: \uC11C\uBC84(${server.id}) \uC6D0\uACA9 URL \uBCF4\uC548 \uC800\uC7A5\uC18C \uC0AD\uC81C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
          );
        }
        for (const envName of server.envNames || []) {
          let readBackEnv = null;
          try {
            readBackEnv = getMcpSecret(this.owner.app, server.id, envName);
          } catch {
            throw new Error(
              `MCP_SECRET_DELETE_FAILED: \uC11C\uBC84(${server.id}) \uD658\uACBD \uBCC0\uC218(${envName}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uC0AD\uC81C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
            );
          }
          if (readBackEnv !== null) {
            throw new Error(
              `MCP_SECRET_DELETE_FAILED: \uC11C\uBC84(${server.id}) \uD658\uACBD \uBCC0\uC218(${envName}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uC0AD\uC81C \uAC80\uC99D\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
            );
          }
        }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith("MCP_SECRET_DELETE_FAILED:")) {
          throw err;
        }
        throw new Error(
          `MCP_SECRET_DELETE_FAILED: \uC11C\uBC84(${server.id}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uC0AD\uC81C\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
        );
      }
      this.setDraftMcpServers(
        (this.owner.draftSettings.mcpServers || []).filter(
          (entry) => entry.id !== serverId
        )
      );
      await this.applyStructuralSettings();
      structuralApplySucceeded = true;
      if (this.owner.backend.status.state !== "stopped") {
        await this.owner.backend.sendMcpSecrets({ strict: true });
      }
    } catch (origError) {
      const rollbackErrors = [];
      let secretRestoreFailed = false;
      this.owner.cancelPendingDraftApply?.();
      for (const [name, val] of Object.entries(secretSnapshot.env)) {
        try {
          restoreSingleEnvSecretWithVerification(
            this.owner.app,
            server.id,
            name,
            val
          );
        } catch (err) {
          secretRestoreFailed = true;
          rollbackErrors.push(
            sanitizeSecretMessage(
              err instanceof Error ? err.message : String(err),
              redactionCandidates
            )
          );
        }
      }
      try {
        restoreSingleHttpUrlWithVerification(
          this.owner.app,
          server.id,
          secretSnapshot.httpUrl
        );
      } catch (err) {
        secretRestoreFailed = true;
        rollbackErrors.push(
          sanitizeSecretMessage(
            err instanceof Error ? err.message : String(err),
            redactionCandidates
          )
        );
      }
      const restoredServers = cloneMcpServers(previousMcpServers);
      if (secretRestoreFailed) {
        const idx = restoredServers.findIndex((s) => s.id === server.id);
        if (idx >= 0) {
          restoredServers[idx] = { ...restoredServers[idx], enabled: false };
        }
        rollbackErrors.push(`MCP_SERVER_RECOVERY_DISABLED: ${server.id}`);
      }
      try {
        this.restoreDraftMcpServers(restoredServers, previousDraft);
      } catch (err) {
        rollbackErrors.push(
          sanitizeSecretMessage(
            err instanceof Error ? err.message : String(err),
            redactionCandidates
          )
        );
      }
      let structuralRollbackSucceeded = false;
      try {
        await this.applyStructuralSettings();
        structuralRollbackSucceeded = true;
      } catch (err) {
        structuralRollbackSucceeded = false;
        rollbackErrors.push(
          sanitizeSecretMessage(
            err instanceof Error ? err.message : String(err),
            redactionCandidates
          )
        );
      }
      if (structuralRollbackSucceeded && this.owner.backend.status.state !== "stopped") {
        try {
          await this.owner.backend.sendMcpSecrets({ strict: true });
        } catch (err) {
          rollbackErrors.push(
            sanitizeSecretMessage(
              err instanceof Error ? err.message : String(err),
              redactionCandidates
            )
          );
        }
      }
      const origMessage = sanitizeSecretMessage(
        origError instanceof Error ? origError.message : String(origError),
        redactionCandidates
      );
      if (rollbackErrors.length > 0) {
        const rollbackMessage = rollbackErrors.join("; ");
        throw new Error(
          `MCP_TRANSACTION_FAILED: ${origMessage}; MCP_ROLLBACK_FAILED: ${rollbackMessage}`
        );
      }
      throw new Error(origMessage);
    }
    try {
      this.owner.settingTab?.display();
    } catch {
    }
  }
};

// src/mcp-server-modal.ts
var McpServerEditorModal = class extends import_obsidian3.Modal {
  constructor(editorOwner, working, callbacks) {
    super(editorOwner.app);
    this.editorOwner = editorOwner;
    this.callbacks = callbacks;
    this.working = working;
    this.originalSafeOrigin = toSafeOrigin(working.url || "");
  }
  working;
  originalSafeOrigin;
  stagedEnvValues = /* @__PURE__ */ new Map();
  stagedHttpUrl = void 0;
  isSaving = false;
  isSaved = false;
  allowCloseAfterSave = false;
  cancelledNewCalled = false;
  envSectionEl = null;
  applyVisibility = null;
  close() {
    if (this.isSaving && !this.allowCloseAfterSave) {
      return;
    }
    super.close();
  }
  onOpen() {
    this.modalEl.addClass("vault-search-mcp-editor");
    this.titleEl.setText("MCP \uC11C\uBC84 \uD3B8\uC9D1");
    this.renderBasics();
    this.renderEnvSection();
    const toolsContainer = this.contentEl.createDiv({
      cls: "vault-search-mcp-tools"
    });
    this.renderActions();
    this.applyVisibility?.();
    void this.populateToolPolicies(toolsContainer);
  }
  hasStoredOrStagedUrl() {
    if (this.stagedHttpUrl !== void 0) {
      return this.stagedHttpUrl !== null && this.stagedHttpUrl !== "";
    }
    if (this.callbacks.hasHttpUrl) {
      return this.callbacks.hasHttpUrl();
    }
    return Boolean(this.working.url);
  }
  hasStoredOrStagedEnv(name) {
    if (this.stagedEnvValues.has(name)) {
      const v = this.stagedEnvValues.get(name);
      return v !== null && v !== "";
    }
    return this.callbacks.hasEnvValue(name);
  }
  renderBasics() {
    const container = this.contentEl.createDiv({
      cls: "vault-search-mcp-editor-basics"
    });
    new import_obsidian3.Setting(container).setName("\uD45C\uC2DC\uBA85").addText(
      (text) => text.setValue(this.working.name).onChange((value) => {
        this.working.name = value;
      })
    );
    const applyTransportVisibility = () => {
      const isHttp = this.working.transport === "http";
      stdioFields.toggleClass("is-hidden", isHttp);
      httpFields.toggleClass("is-hidden", !isHttp);
      if (this.envSectionEl) {
        this.envSectionEl.toggleClass("is-hidden", isHttp);
      }
      const isCustom = this.working.cwd !== "vault" && this.working.cwd !== "plugin";
      cwdCustomField.toggleClass("is-hidden", !isCustom);
    };
    this.applyVisibility = applyTransportVisibility;
    new import_obsidian3.Setting(container).setName("\uC5F0\uACB0 \uBC29\uC2DD").setDesc(
      "\uB85C\uCEEC \uBA85\uB839\uC740 \uC774 \uCEF4\uD4E8\uD130\uC5D0\uC11C \uC790\uC2DD \uD504\uB85C\uC138\uC2A4\uB85C \uC2E4\uD589\uB429\uB2C8\uB2E4. \uC6D0\uACA9 URL\uC740 \uC2A4\uD2B8\uB9AC\uBC0D HTTP MCP \uC11C\uBC84\uC5D0 \uC9C1\uC811 \uC5F0\uACB0\uD569\uB2C8\uB2E4."
    ).addDropdown(
      (dropdown) => dropdown.addOption("stdio", "\uB85C\uCEEC \uBA85\uB839 (stdio)").addOption("http", "\uC6D0\uACA9 URL (HTTP)").setValue(this.working.transport).onChange((value) => {
        this.working.transport = value === "http" ? "http" : "stdio";
        applyTransportVisibility();
      })
    );
    const stdioFields = container.createDiv();
    const httpFields = container.createDiv();
    new import_obsidian3.Setting(stdioFields).setName("\uC2E4\uD589 \uBA85\uB839").setDesc(
      "\uC608: python, npx, C:\\tools\\server.exe \u2014 \uC178\uC744 \uAC70\uCE58\uC9C0 \uC54A\uACE0 \uC9C1\uC811 \uC2E4\uD589\uB429\uB2C8\uB2E4."
    ).addText(
      (text) => text.setValue(this.working.command).onChange((value) => {
        this.working.command = value;
      })
    );
    new import_obsidian3.Setting(stdioFields).setName("\uC778\uC790").setDesc("\uD55C \uC904\uC5D0 \uD558\uB098\uC529 \uC785\uB825\uD569\uB2C8\uB2E4.").addTextArea((text) => {
      text.setValue(this.working.args.join("\n")).onChange((value) => {
        this.working.args = value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
      });
      text.inputEl.rows = 3;
    });
    const cwdSetting = new import_obsidian3.Setting(stdioFields).setName("\uC791\uC5C5 \uD3F4\uB354");
    const cwdCustomField = stdioFields.createDiv();
    cwdSetting.addDropdown(
      (dropdown) => dropdown.addOption("vault", "\uBCFC\uD2B8 \uB8E8\uD2B8").addOption("plugin", "\uD50C\uB7EC\uADF8\uC778 \uD3F4\uB354").addOption("custom", "\uC9C1\uC811 \uC9C0\uC815").setValue(
        this.working.cwd === "vault" || this.working.cwd === "plugin" ? this.working.cwd : "custom"
      ).onChange((value) => {
        if (value === "custom") {
          if (this.working.cwd === "vault" || this.working.cwd === "plugin") {
            this.working.cwd = "";
          }
        } else {
          this.working.cwd = value;
        }
        applyTransportVisibility();
      })
    );
    new import_obsidian3.Setting(cwdCustomField).setName("\uC791\uC5C5 \uD3F4\uB354 \uACBD\uB85C").setDesc("\uC9C1\uC811 \uC9C0\uC815 \uC2DC \uC0AC\uC6A9\uD560 \uC808\uB300 \uACBD\uB85C\uC785\uB2C8\uB2E4.").addText(
      (text) => text.setPlaceholder("\uC608: C:\\tools\\mcp-server").setValue(
        this.working.cwd !== "vault" && this.working.cwd !== "plugin" ? this.working.cwd : ""
      ).onChange((value) => {
        if (value.trim()) this.working.cwd = value.trim();
      })
    );
    const httpSetting = new import_obsidian3.Setting(httpFields).setName("\uC11C\uBC84 URL").setDesc(
      "\uC11C\uBE44\uC2A4\uC5D0\uC11C \uBC1C\uAE09\uD55C \uC804\uCCB4 \uC811\uC18D URL\uC744 \uC785\uB825\uD558\uC138\uC694. \uC804\uCCB4 URL\uC740 Obsidian \uBCF4\uC548 \uC800\uC7A5\uC18C\uC5D0\uB9CC \uBCF4\uAD00\uB418\uBA70, \uC124\uC815 \uD30C\uC77C\uACFC \uC0C1\uD0DC \uBAA9\uB85D\uC5D0\uB294 \uB3C4\uBA54\uC778(\uC624\uB9AC\uC9C4)\uB9CC \uD45C\uC2DC\uB429\uB2C8\uB2E4."
    );
    const httpWarningEl = httpFields.createDiv({
      cls: "vault-search-mcp-http-warning is-hidden"
    });
    httpWarningEl.setText(
      "\uACBD\uACE0: \uBE44-\uB8E8\uD504\uBC31 HTTP \uC5F0\uACB0\uC740 \uC554\uD638\uD654\uB418\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. \uC6D0\uACA9 \uC11C\uBC84\uB294 HTTPS\uB97C \uAD8C\uC7A5\uD569\uB2C8\uB2E4."
    );
    let urlInputEl = null;
    const renderHttpField = () => {
      const stored = this.hasStoredOrStagedUrl();
      const originDisplay = this.working.url ? ` (\uD45C\uC2DC \uC624\uB9AC\uC9C4: ${toSafeOrigin(this.working.url)})` : "";
      httpSetting.setDesc(
        `\uC804\uCCB4 URL\uC740 \uBCF4\uC548 \uC800\uC7A5\uC18C\uC5D0\uB9CC \uBCF4\uAD00\uB429\uB2C8\uB2E4. \uD604\uC7AC \uC0C1\uD0DC: ${stored ? "\uC800\uC7A5\uB428" : "\uBBF8\uC800\uC7A5"}${originDisplay}`
      );
      try {
        const checkUrl = this.stagedHttpUrl || this.working.url;
        if (checkUrl) {
          const parsed = new URL(checkUrl);
          if (parsed.protocol === "http:" && !isLoopbackHost(parsed.hostname)) {
            httpWarningEl.removeClass("is-hidden");
          } else {
            httpWarningEl.addClass("is-hidden");
          }
        } else {
          httpWarningEl.addClass("is-hidden");
        }
      } catch {
        httpWarningEl.addClass("is-hidden");
      }
    };
    httpSetting.addText((text) => {
      urlInputEl = text.inputEl;
      if (text.inputEl) {
        text.inputEl.type = "password";
        if (typeof text.inputEl.setAttribute === "function") {
          text.inputEl.setAttribute("aria-label", "\uC6D0\uACA9 MCP \uC11C\uBC84 \uC804\uCCB4 URL");
        }
      }
      const stored = this.hasStoredOrStagedUrl();
      text.setPlaceholder(
        stored ? "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022 (\uBCC0\uACBD \uC2DC \uC0C8 \uC804\uCCB4 URL \uC785\uB825)" : "https://example.com/mcp?token=..."
      ).onChange((value) => {
        const trimmed = value.trim();
        if (trimmed) {
          this.stagedHttpUrl = trimmed;
          const safe = toSafeOrigin(trimmed);
          this.working.url = safe;
        } else {
          this.stagedHttpUrl = void 0;
          this.working.url = this.originalSafeOrigin;
        }
        renderHttpField();
      });
    });
    httpSetting.addButton(
      (button) => button.setButtonText("URL \uC0AD\uC81C").setWarning().onClick(() => {
        this.stagedHttpUrl = "";
        this.working.url = "";
        if (urlInputEl) urlInputEl.value = "";
        renderHttpField();
        new import_obsidian3.Notice("\uC6D0\uACA9 URL\uC774 \uC0AD\uC81C \uB300\uAE30 \uC0C1\uD0DC\uB85C \uC124\uC815\uB418\uC5C8\uC2B5\uB2C8\uB2E4. '\uC800\uC7A5' \uC2DC \uC644\uC804\uD788 \uC0AD\uC81C\uB429\uB2C8\uB2E4.", 4e3);
      })
    );
    renderHttpField();
    applyTransportVisibility();
  }
  renderEnvSection() {
    const section = this.contentEl.createDiv({ cls: "vault-search-mcp-env" });
    this.envSectionEl = section;
    section.createEl("div", {
      cls: "setting-item-name",
      text: "\uD658\uACBD \uBCC0\uC218 (\uAC12\uC740 \uBCF4\uC548 \uC800\uC7A5\uC18C\uC5D0\uB9CC \uC800\uC7A5)"
    });
    const renderRows = () => {
      section.querySelectorAll(".vault-search-mcp-env-row").forEach((row) => row.remove());
      for (const envName of [...this.working.envNames]) {
        const row = section.createDiv({ cls: "vault-search-mcp-env-row" });
        row.createEl("span", {
          text: envName,
          cls: "vault-search-mcp-env-name"
        });
        const stored = this.hasStoredOrStagedEnv(envName);
        row.createEl("span", {
          text: stored ? "\uC800\uC7A5\uB428" : "\uBBF8\uC800\uC7A5",
          cls: `vault-search-mcp-env-state ${stored ? "is-set" : "is-unset"}`
        });
        const input = document.createElement("input");
        input.type = "password";
        input.placeholder = stored ? "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022 (\uBCC0\uACBD \uC2DC \uC785\uB825)" : "\uAC12 \uC785\uB825";
        input.setAttribute("aria-label", `${envName} \uAC12`);
        input.className = "vault-search-mcp-env-input";
        row.appendChild(input);
        const save = row.createEl("button", {
          text: "\uC785\uB825",
          attr: { type: "button", "aria-label": `${envName} \uAC12 \uC785\uB825` }
        });
        save.addEventListener("click", () => {
          const val = input.value;
          this.stagedEnvValues.set(envName, val);
          input.value = "";
          renderRows();
          new import_obsidian3.Notice(
            `${envName} \uAC12\uC774 \uC900\uBE44\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uBAA8\uB2EC\uC758 '\uC800\uC7A5' \uBC84\uD2BC\uC744 \uB204\uB974\uBA74 \uBCF4\uC548 \uC800\uC7A5\uC18C\uC5D0 \uBC18\uC601\uB429\uB2C8\uB2E4.`,
            4e3
          );
        });
        const remove = row.createEl("button", {
          text: "\uC0AD\uC81C",
          attr: { type: "button", "aria-label": `${envName} \uD658\uACBD \uBCC0\uC218 \uC81C\uAC70` }
        });
        remove.addEventListener("click", () => {
          this.working.envNames = this.working.envNames.filter(
            (name) => name !== envName
          );
          this.stagedEnvValues.set(envName, null);
          renderRows();
        });
      }
    };
    renderRows();
    const addRow = section.createDiv({ cls: "vault-search-mcp-env-add" });
    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.placeholder = "\uD658\uACBD \uBCC0\uC218 \uC774\uB984 (\uC608: GITHUB_TOKEN)";
    nameInput.setAttribute("aria-label", "\uC0C8 \uD658\uACBD \uBCC0\uC218 \uC774\uB984");
    nameInput.className = "vault-search-mcp-env-input";
    addRow.appendChild(nameInput);
    addRow.createEl("button", { text: "\uBCC0\uC218 \uCD94\uAC00", attr: { type: "button" } }).addEventListener("click", () => {
      const name = nameInput.value.trim();
      if (!/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(name)) {
        new import_obsidian3.Notice("\uD658\uACBD \uBCC0\uC218 \uC774\uB984 \uD615\uC2DD\uC774 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.", 5e3);
        return;
      }
      if (this.working.envNames.includes(name)) {
        new import_obsidian3.Notice("\uC774\uBBF8 \uB4F1\uB85D\uB41C \uC774\uB984\uC785\uB2C8\uB2E4.", 5e3);
        return;
      }
      this.working.envNames = [...this.working.envNames, name];
      nameInput.value = "";
      renderRows();
    });
  }
  async populateToolPolicies(wrap) {
    try {
      const status = await this.editorOwner.refreshMcpStatus();
      const serverStatus = status.servers.find(
        (entry) => entry.id === this.working.id
      );
      if (!serverStatus || serverStatus.tools === 0) return;
      wrap.empty();
      wrap.createEl("div", {
        cls: "setting-item-name",
        text: `\uBC1C\uACAC\uB41C \uB3C4\uAD6C (${serverStatus.tools}) \u2014 \uC2E4\uD589 \uC804 \uC2B9\uC778 \uC5EC\uBD80`
      });
      const allTools = Array.from(
        /* @__PURE__ */ new Set([
          ...Object.keys(this.working.toolPolicies),
          ...serverStatus.tool_names || []
        ])
      ).sort();
      const renderSegmented = (parent, tools, current) => {
        const seg = parent.createDiv({ cls: "vault-search-policy-seg" });
        for (const [value, label, icon] of [
          ["allow", "\uC790\uB3D9 \uD5C8\uC6A9", "\u2713"],
          ["ask", "\uC2B9\uC778 \uC694\uAD6C", "\u270B"],
          ["deny", "\uAC70\uBD80", "\u2298"]
        ]) {
          const button = seg.createEl("button", {
            text: `${icon} ${label}`,
            cls: `vault-search-policy-option seg-${value}${current === value ? " is-active" : ""}`,
            attr: {
              type: "button",
              "aria-label": `${tools.length > 1 ? `${tools.length}\uAC1C \uB3C4\uAD6C` : tools[0]} ${label}`,
              "aria-pressed": String(current === value)
            }
          });
          button.addEventListener("click", () => {
            this.working.toolPolicies = tools.length === 1 ? { ...this.working.toolPolicies, [tools[0]]: value } : withPolicyForAll(this.working.toolPolicies, tools, value);
            renderRows();
          });
        }
      };
      const renderRows = () => {
        wrap.querySelectorAll(
          ".vault-search-mcp-tool-row,.vault-search-mcp-tools-all"
        ).forEach((row) => row.remove());
        const allRow = wrap.createDiv({ cls: "vault-search-mcp-tools-all" });
        allRow.createEl("span", {
          text: "\uBAA8\uB4E0 \uB3C4\uAD6C",
          cls: "vault-search-mcp-tool-name"
        });
        renderSegmented(allRow, allTools, this.majorityPolicy(allTools));
        for (const tool of allTools) {
          const row = wrap.createDiv({ cls: "vault-search-mcp-tool-row" });
          row.createEl("span", {
            text: tool,
            cls: "vault-search-mcp-tool-name"
          });
          renderSegmented(
            row,
            [tool],
            this.working.toolPolicies[tool] || "ask"
          );
        }
      };
      renderRows();
    } catch {
    }
  }
  /** The policy shown on the bulk row: the common value across tools, or
   *  "ask" when they disagree (safe default wins ties). */
  majorityPolicy(tools) {
    let allow = true;
    let deny = true;
    for (const tool of tools) {
      const policy = this.working.toolPolicies[tool] || "ask";
      if (policy !== "allow") allow = false;
      if (policy !== "deny") deny = false;
    }
    if (allow) return "allow";
    if (deny) return "deny";
    return "ask";
  }
  onClose() {
    if (!this.isSaved && !this.isCommittedEntry && !this.cancelledNewCalled) {
      this.cancelledNewCalled = true;
      this.callbacks.onCancelledNew?.();
    }
    this.contentEl.empty();
  }
  renderActions() {
    const bar = this.contentEl.createDiv({
      cls: "vault-search-mcp-editor-actions"
    });
    let saveButton = null;
    let cancelButton = null;
    new import_obsidian3.Setting(bar).addButton((button) => {
      cancelButton = button;
      button.setButtonText("\uCDE8\uC18C").onClick(() => {
        if (this.isSaving) return;
        this.close();
      });
    }).addButton((button) => {
      saveButton = button;
      button.setButtonText("\uC800\uC7A5").setCta().onClick(async () => {
        if (this.isSaving) return;
        const problem = validateMcpServerForm(this.working, {
          hasStoredUrl: this.hasStoredOrStagedUrl(),
          stagedRawUrl: this.stagedHttpUrl
        });
        if (problem) {
          new import_obsidian3.Notice(problem, 5e3);
          return;
        }
        this.isSaving = true;
        this.allowCloseAfterSave = false;
        const formElements = Array.from(
          this.modalEl.querySelectorAll("input, textarea, select, button")
        );
        const previousDisabledStates = formElements.map((el) => el.disabled);
        formElements.forEach((el) => {
          el.disabled = true;
        });
        try {
          const workingSnapshot = {
            ...this.working,
            args: [...this.working.args],
            envNames: [...this.working.envNames],
            toolPolicies: { ...this.working.toolPolicies }
          };
          const envValues = {};
          const removedEnvNames = [];
          for (const [name, val] of this.stagedEnvValues.entries()) {
            if (val === null || val === "") removedEnvNames.push(name);
            else envValues[name] = val;
          }
          const stagedSnapshot = {
            envValues,
            removedEnvNames,
            httpUrl: this.stagedHttpUrl
          };
          if (this.callbacks.onSave) {
            await this.callbacks.onSave(workingSnapshot, stagedSnapshot);
          } else {
            await this.commitStagedSecrets();
            this.callbacks.onSaved?.();
          }
          this.allowCloseAfterSave = true;
          this.isSaved = true;
          this.close();
        } catch (error) {
          this.isSaving = false;
          this.allowCloseAfterSave = false;
          formElements.forEach((el, idx) => {
            el.disabled = previousDisabledStates[idx] ?? false;
          });
          const rawMsg = error instanceof Error ? error.message : String(error);
          const envVals = Array.from(this.stagedEnvValues.values()).filter(
            (v) => Boolean(v)
          );
          const sanitized = sanitizeSecretMessage(rawMsg, [
            this.stagedHttpUrl,
            ...envVals
          ]);
          new import_obsidian3.Notice(sanitized, 8e3);
        }
      });
    });
  }
  async commitStagedSecrets() {
    try {
      if (this.callbacks.saveAllSecrets) {
        const envValues = {};
        const removedEnvNames = [];
        for (const [name, val] of this.stagedEnvValues.entries()) {
          if (val === null || val === "") removedEnvNames.push(name);
          else envValues[name] = val;
        }
        await this.callbacks.saveAllSecrets({
          envValues,
          removedEnvNames,
          httpUrl: this.stagedHttpUrl
        });
        return;
      }
      if (this.stagedHttpUrl !== void 0) {
        if (this.stagedHttpUrl === null || this.stagedHttpUrl === "") {
          if (this.callbacks.removeHttpUrl) {
            await this.callbacks.removeHttpUrl();
          }
        } else {
          if (this.callbacks.saveHttpUrl) {
            await this.callbacks.saveHttpUrl(this.stagedHttpUrl);
          }
        }
      }
      for (const [name, val] of this.stagedEnvValues.entries()) {
        if (val === null || val === "") {
          if (this.callbacks.removeEnvValue) {
            await this.callbacks.removeEnvValue(name);
          }
        } else {
          if (this.callbacks.saveEnvValue) {
            await this.callbacks.saveEnvValue(name, val);
          }
        }
      }
    } catch (err) {
      if (err instanceof Error && (err.message.startsWith("MCP_SECRET_COMMIT_FAILED:") || err.message.startsWith("MCP_SECRET_DELETE_FAILED:") || err.message.startsWith("MCP_SECRET_SNAPSHOT_FAILED:") || err.message.startsWith("MCP_SECRET_RESTORE_FAILED:") || err.message.startsWith("MCP_TRANSACTION_FAILED:"))) {
        throw err;
      }
      throw new Error(
        `MCP_SECRET_COMMIT_FAILED: \uC11C\uBC84(${this.working.id}) \uBCF4\uC548 \uC800\uC7A5\uC18C \uBC18\uC601\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.`
      );
    }
  }
  /** True once onSaved ran (or the entry already exists in the list); a
   *  cancel before that means the brand-new entry must be rolled back. */
  get isCommittedEntry() {
    return (this.editorOwner.draftSettings.mcpServers || []).some(
      (server) => server.id === this.working.id
    );
  }
};

// src/settings-tab.ts
var import_obsidian7 = require("obsidian");

// src/model-catalog.ts
var OPENAI_NON_CHAT_MARKERS = [
  "audio",
  "dall-e",
  "embedding",
  "image",
  "moderation",
  "realtime",
  "transcribe",
  "tts",
  "whisper"
];
var OPENAI_DATED_SNAPSHOT = /-\d{4}-\d{2}-\d{2}$/;
function isSelectableAnswerModel(provider, modelId) {
  if (provider !== "openai") return true;
  const normalized = modelId.trim().toLowerCase();
  if (!normalized || OPENAI_NON_CHAT_MARKERS.some((marker) => normalized.includes(marker))) {
    return false;
  }
  if (OPENAI_DATED_SNAPSHOT.test(normalized)) return false;
  return /^(?:gpt(?:-|$)|chatgpt-|codex-|o\d+(?:-|$))/.test(normalized);
}
function normalizeProviderModels(provider, data) {
  const models = data.map((item) => {
    if (!item || typeof item !== "object") return null;
    const value = item;
    const id = typeof value.id === "string" ? value.id.trim() : "";
    if (!id || !isSelectableAnswerModel(provider, id)) return null;
    if (provider === "command-code" && Array.isArray(value.supported_endpoints) && value.supported_endpoints.length > 0) {
      const supportsChatCompletions = value.supported_endpoints.some(
        (endpoint) => typeof endpoint === "string" && endpoint.trim().toLowerCase().endsWith("/chat/completions")
      );
      if (!supportsChatCompletions) return null;
    }
    return {
      id,
      created: typeof value.created === "number" ? value.created : 0
    };
  }).filter((item) => item !== null).sort((a, b) => b.created - a.created || a.id.localeCompare(b.id));
  return [...new Set(models.map((item) => item.id))].slice(0, 200);
}
function chooseProviderModel(availableModels, rememberedModel, fallbackModel) {
  const remembered = rememberedModel?.trim() || "";
  if (availableModels.length) {
    return availableModels.includes(remembered) ? remembered : availableModels[0];
  }
  return remembered || fallbackModel;
}

// src/api-agent-settings.ts
var import_obsidian4 = require("obsidian");
function renderApiAgentSettings(containerEl, owner, draft) {
  containerEl.createEl("h3", { text: "API \uC5D0\uC774\uC804\uD2B8 \uADDC\uCE59" });
  const metaText = () => {
    const length = (draft.answerProjectRules || "").length;
    const parts = [`\uD604\uC7AC ${length}\uC790 / \uCD5C\uB300 ${MAX_PROJECT_RULES_CHARS}\uC790`];
    if (draft.answerProjectRulesSource === "agents-md") {
      parts.push("\uCD9C\uCC98: AGENTS.md \uAC00\uC838\uC624\uAE30");
      if (draft.answerProjectRulesImportedAt) {
        const date = new Date(draft.answerProjectRulesImportedAt);
        if (!Number.isNaN(date.getTime())) {
          parts.push(`\uAC00\uC838\uC628 \uC2DC\uAC01: ${date.toLocaleString()}`);
        }
      }
      if (draft.answerProjectRulesHash) {
        parts.push(`SHA-256: ${draft.answerProjectRulesHash}`);
      }
    }
    return parts.join(" \xB7 ");
  };
  const rulesSetting = new import_obsidian4.Setting(containerEl).setName("\uD504\uB85C\uC81D\uD2B8 \uADDC\uCE59").setDesc(
    "API provider\uC5D0 \uC804\uC1A1\uB418\uB294 \uD504\uB85C\uC81D\uD2B8 \uC9C0\uCE68\uC785\uB2C8\uB2E4. \uC81C\uD488 \uBCF4\uC548 \uADDC\uCE59\xB7\uB3C4\uAD6C \uC2B9\uC778\xB7\uBCFC\uD2B8 \uACBD\uACC4\uBCF4\uB2E4 \uC6B0\uC120\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. \uBBFC\uAC10\uD55C \uAC12(API \uD0A4, \uBE44\uBC00\uBC88\uD638 \uB4F1)\uC740 \uB123\uC9C0 \uB9C8\uC138\uC694."
  ).setClass("vault-search-project-rules");
  const control = rulesSetting.controlEl;
  control.addClass("vault-search-project-rules-control");
  const counter = control.createDiv({
    cls: "vault-search-project-rules-meta",
    text: metaText()
  });
  const textarea = document.createElement("textarea");
  textarea.className = "vault-search-project-rules-textarea";
  textarea.rows = 6;
  textarea.spellcheck = false;
  textarea.value = draft.answerProjectRules || "";
  textarea.setAttribute("aria-label", "\uD504\uB85C\uC81D\uD2B8 \uADDC\uCE59 \uD3B8\uC9D1");
  textarea.addEventListener("input", () => {
    let value = textarea.value;
    if (value.length > MAX_PROJECT_RULES_CHARS) {
      value = value.slice(0, MAX_PROJECT_RULES_CHARS);
      textarea.value = value;
      new import_obsidian4.Notice(
        `\uD504\uB85C\uC81D\uD2B8 \uADDC\uCE59\uC740 \uCD5C\uB300 ${MAX_PROJECT_RULES_CHARS}\uC790\uAE4C\uC9C0 \uC785\uB825\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.`,
        5e3
      );
    }
    draft.answerProjectRules = value;
    if (draft.answerProjectRulesSource === "agents-md" && value) {
      draft.answerProjectRulesSource = "custom";
    }
    counter.setText(metaText());
  });
  control.appendChild(textarea);
  new import_obsidian4.Setting(containerEl).setName("AGENTS.md \uAC00\uC838\uC624\uAE30").setDesc(
    "\uBCFC\uD2B8 \uB8E8\uD2B8\uC758 AGENTS.md \uB0B4\uC6A9\uC744 \uC704 \uC785\uB825\uCC3D\uC73C\uB85C \uBCF5\uC0AC\uD569\uB2C8\uB2E4(\uC2A4\uB0C5\uC0F7). \uC774\uD6C4 \uD30C\uC77C\uC774 \uBC14\uB00C\uC5B4\uB3C4 \uC790\uB3D9 \uBC18\uC601\uB418\uC9C0 \uC54A\uC73C\uBA70, \uC124\uC815 \uC801\uC6A9 \uC2DC \uC800\uC7A5\uB429\uB2C8\uB2E4."
  ).addButton(
    (button) => button.setButtonText("\uAC00\uC838\uC624\uAE30").onClick(async () => {
      try {
        await owner.importAgentsMd();
        textarea.value = draft.answerProjectRules || "";
        counter.setText(metaText());
      } catch (error) {
        new import_obsidian4.Notice(
          error instanceof Error ? error.message : String(error),
          8e3
        );
      }
    })
  ).addButton(
    (button) => button.setButtonText("\uBE44\uC6B0\uAE30").onClick(() => {
      owner.clearProjectRules();
      textarea.value = "";
      counter.setText(metaText());
    })
  );
}

// src/mcp-settings.ts
var import_obsidian5 = require("obsidian");
var STATE_LABELS = {
  disabled: "\uBE44\uD65C\uC131",
  awaiting_secret: "\uD658\uACBD \uBCC0\uC218 \uB300\uAE30",
  connecting: "\uC5F0\uACB0 \uC911",
  connected: "\uC5F0\uACB0\uB428",
  error: "\uC624\uB958"
};
function renderMcpSettings(containerEl, owner, draft) {
  containerEl.createEl("h3", { text: "MCP \uC11C\uBC84" });
  new import_obsidian5.Setting(containerEl).setName("\uB85C\uCEEC/\uC6D0\uACA9 MCP \uC11C\uBC84 \uC0AC\uC6A9").setDesc(
    "\uB4F1\uB85D\uD55C MCP \uC11C\uBC84\uC758 \uB3C4\uAD6C\uB97C API \uBAA8\uB378\uC774 \uBC1C\uACAC\uD558\uACE0 \uD638\uCD9C\uD569\uB2C8\uB2E4. \uC0C8 \uB3C4\uAD6C\uB294 \uAE30\uBCF8\uC801\uC73C\uB85C \uC2E4\uD589 \uC804 \uC2B9\uC778\uC744 \uC694\uAD6C\uD569\uB2C8\uB2E4."
  ).addToggle(
    (toggle) => toggle.setValue(draft.mcpEnabled).onChange((value) => {
      draft.mcpEnabled = value;
    })
  );
  const statusBox = containerEl.createDiv({
    cls: "vault-search-mcp-status",
    text: "\uC0C1\uD0DC\uB97C \uD655\uC778\uD558\uB294 \uC911\u2026"
  });
  void owner.refreshMcpStatus().then((status) => {
    renderStatusLine(statusBox, status);
  }).catch(() => {
    statusBox.setText("\uBC31\uC5D4\uB4DC\uAC00 \uC2E4\uD589 \uC911\uC774 \uC544\uB2D9\uB2C8\uB2E4. \uC2DC\uC791 \uD6C4 \uC0C1\uD0DC\uAC00 \uD45C\uC2DC\uB429\uB2C8\uB2E4.");
  });
  for (const server of draft.mcpServers || []) {
    renderServerRow(containerEl, owner, server);
  }
  new import_obsidian5.Setting(containerEl).setName("\uC11C\uBC84 \uCD94\uAC00").setDesc(`\uCD5C\uB300 ${MAX_MCP_SERVERS}\uAC1C\uAE4C\uC9C0 \uB4F1\uB85D\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uC800\uC7A5\uC740 \uC785\uB825\uCC3D\uC5D0\uC11C \uC644\uB8CC\uD569\uB2C8\uB2E4.`).addButton(
    (button) => button.setButtonText("\uCD94\uAC00").onClick(() => {
      if ((draft.mcpServers || []).length >= MAX_MCP_SERVERS) {
        new import_obsidian5.Notice(`MCP \uC11C\uBC84\uB294 \uCD5C\uB300 ${MAX_MCP_SERVERS}\uAC1C\uC785\uB2C8\uB2E4.`, 5e3);
        return;
      }
      owner.openMcpServerEditor();
    })
  );
}
function renderServerRow(containerEl, owner, server) {
  const kindLabel = server.transport === "http" ? "\uC6D0\uACA9 URL" : "\uB85C\uCEEC \uBA85\uB839";
  new import_obsidian5.Setting(containerEl).setName(server.name || "(\uC774\uB984 \uC5C6\uC74C)").setDesc(`${kindLabel} \xB7 ${describeMcpServer(server)}`).addToggle(
    (toggle) => toggle.setValue(server.enabled).onChange((value) => {
      owner.draftSettings.mcpServers = (owner.draftSettings.mcpServers || []).map(
        (s) => s.id === server.id ? { ...s, enabled: value } : s
      );
    })
  ).addButton(
    (button) => button.setButtonText("\uC218\uC815").setTooltip("\uC774 \uC11C\uBC84\uC758 \uC5F0\uACB0 \uBC29\uC2DD\xB7\uBA85\uB839\xB7\uD658\uACBD \uBCC0\uC218\uB97C \uD3B8\uC9D1\uD569\uB2C8\uB2E4").onClick(() => owner.openMcpServerEditor(server.id))
  ).addButton(
    (button) => button.setButtonText("\uC0AD\uC81C").setWarning().onClick(async () => {
      if (!window.confirm(`MCP \uC11C\uBC84 '${server.name}'\uC744(\uB97C) \uC0AD\uC81C\uD560\uAE4C\uC694?`))
        return;
      button.setDisabled(true);
      try {
        await owner.deleteMcpServer(server.id);
      } catch (err) {
        button.setDisabled(false);
        const msg = err instanceof Error ? err.message : String(err);
        new import_obsidian5.Notice(`MCP \uC11C\uBC84 \uC0AD\uC81C \uC2E4\uD328: ${msg}`, 6e3);
      }
    })
  );
}
function renderStatusLine(box, status) {
  box.empty();
  const problems = status.config_problems || [];
  const lines = [];
  if (!status.enabled) {
    lines.push(
      "MCP\uAC00 \uC804\uC5ED\uC801\uC73C\uB85C \uAEBC\uC838 \uC788\uC2B5\uB2C8\uB2E4 \u2014 \uC704\uC758 '\uB85C\uCEEC/\uC6D0\uACA9 MCP \uC11C\uBC84 \uC0AC\uC6A9' \uC2A4\uC704\uCE58\uB97C \uCF1C\uACE0 \uC800\uC7A5\uD558\uC138\uC694."
    );
  }
  for (const server of status.servers) {
    const label = STATE_LABELS[server.state] || server.state;
    lines.push(
      `${server.name}: ${label}${server.message ? ` (${server.message})` : ""} \xB7 \uB3C4\uAD6C ${server.tools}\uAC1C`
    );
  }
  if (!lines.length) lines.push("\uB4F1\uB85D\uB41C \uC11C\uBC84\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.");
  if (problems.length) lines.push(`\uC124\uC815 \uACBD\uACE0: ${problems.join(" / ")}`);
  const surface = status.tool_surface;
  if (surface?.tools_truncated) {
    lines.push(
      `\uB3C4\uAD6C \uC218 \uC81C\uD55C: \uBC1C\uACAC ${surface.discovered_tools}\uAC1C \uC911 ${surface.exposed_mcp_tools}\uAC1C\uB9CC \uBAA8\uB378\uC5D0 \uB178\uCD9C\uB429\uB2C8\uB2E4 (\uCD5C\uB300 100\uAC1C).`
    );
  }
  if (surface?.schema_truncated) {
    lines.push("\uC2A4\uD0A4\uB9C8 \uD06C\uAE30 \uC81C\uD55C: \uC77C\uBD80 \uB3C4\uAD6C \uC815\uC758\uAC00 \uC694\uCCAD \uD55C\uB3C4\uB97C \uCD08\uACFC\uD574 \uC81C\uC678\uB418\uC5C8\uC2B5\uB2C8\uB2E4.");
  }
  box.setText(lines.join("\n"));
}

// src/skill-settings.ts
var import_obsidian6 = require("obsidian");
var PROJECT_ROOT_SUGGESTIONS = [
  { id: "project:.claude", path: ".claude/skills", label: "Claude Code (.claude/skills)" },
  { id: "project:.agents", path: ".agents/skills", label: "\uBC94\uC6A9 \uC5D0\uC774\uC804\uD2B8 (.agents/skills)" },
  { id: "project:.opencode", path: ".opencode/skills", label: "OpenCode (.opencode/skills)" }
];
var STATE_LABELS2 = {
  ok: "\uC815\uC0C1",
  disabled: "\uBE44\uD65C\uC131",
  missing: "\uACBD\uB85C \uC5C6\uC74C",
  error: "\uC624\uB958"
};
function renderSkillSettings(containerEl, owner, draft) {
  containerEl.createEl("h3", { text: "\uC2A4\uD0AC" });
  new import_obsidian6.Setting(containerEl).setName("\uC2A4\uD0AC \uC0AC\uC6A9").setDesc(
    "\uBCFC\uD2B8\uC640 \uC0AC\uC6A9\uC790\uAC00 \uC9C0\uC815\uD55C \uACBD\uB85C\uC758 SKILL.md\uB97C \uCE74\uD0C8\uB85C\uADF8\uB85C \uC81C\uACF5\uD558\uACE0, \uBAA8\uB378\uC774 \uD544\uC694\uD55C \uC2A4\uD0AC\uB9CC \uC810\uC9C4\uC801\uC73C\uB85C \uBD88\uB7EC\uC635\uB2C8\uB2E4. \uC2A4\uD06C\uB9BD\uD2B8\uB294 \uC2E4\uD589\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4."
  ).addToggle(
    (toggle) => toggle.setValue(draft.skillsEnabled).onChange((value) => {
      draft.skillsEnabled = value;
    })
  );
  const statusBox = containerEl.createDiv({
    cls: "vault-search-skill-status",
    text: "\uC2A4\uD0AC \uC0C1\uD0DC\uB97C \uD655\uC778\uD558\uB294 \uC911\u2026"
  });
  const rootsContainer = containerEl.createDiv({
    cls: "vault-search-skill-roots"
  });
  const skillsContainer = containerEl.createDiv({
    cls: "vault-search-skill-catalog"
  });
  const renderStatus = (status) => {
    if (!status) {
      statusBox.setText(
        "\uBC31\uC5D4\uB4DC\uAC00 \uC2E4\uD589 \uC911\uC774 \uC544\uB2D9\uB2C8\uB2E4. \uC2DC\uC791 \uD6C4 \uC0C1\uD0DC\uAC00 \uD45C\uC2DC\uB429\uB2C8\uB2E4."
      );
      return;
    }
    statusBox.empty();
    const lines = [
      `\uD65C\uC131 \uC2A4\uD0AC ${status.active_count}\uAC1C \xB7 \uCE74\uD0C8\uB85C\uADF8 \uC57D ${status.catalog_chars}\uC790`
    ];
    for (const root of status.roots) {
      const label = STATE_LABELS2[root.state] || root.state;
      lines.push(
        `${root.id}: ${label}${root.message ? ` (${root.message})` : ""} \xB7 \uC2A4\uD0AC ${root.skills}\uAC1C`
      );
    }
    for (const conflict of status.conflicts) lines.push(`\uCDA9\uB3CC: ${conflict}`);
    for (const problem of status.problems) lines.push(`\uACBD\uACE0: ${problem}`);
    statusBox.setText(lines.join("\n"));
    renderCatalog(skillsContainer, owner, draft, status);
  };
  void owner.refreshSkillsStatus().then(renderStatus).catch(() => renderStatus(null));
  renderRoots(rootsContainer, owner, draft);
  new import_obsidian6.Setting(containerEl).setName("\uC2A4\uD0AC \uB8E8\uD2B8 \uCD94\uAC00").setDesc("\uBCFC\uD2B8 \uAE30\uC900 \uC0C1\uB300 \uACBD\uB85C(\uAD8C\uC7A5) \uB610\uB294 \uC808\uB300 \uACBD\uB85C. \uB8E8\uD2B8 \uBC14\uB85C \uC544\uB798\uC758 */SKILL.md\uC744 \uD0D0\uC0C9\uD569\uB2C8\uB2E4.").addButton(
    (button) => button.setButtonText("\uB8E8\uD2B8 \uCD94\uAC00").onClick(() => {
      if ((draft.skillRoots || []).length >= MAX_SKILL_ROOTS) {
        new import_obsidian6.Notice(`\uC2A4\uD0AC \uB8E8\uD2B8\uB294 \uCD5C\uB300 ${MAX_SKILL_ROOTS}\uAC1C\uC785\uB2C8\uB2E4.`, 5e3);
        return;
      }
      const pathInput = document.createElement("input");
      pathInput.type = "text";
      pathInput.placeholder = ".claude/skills";
      pathInput.setAttribute("aria-label", "\uC0C8 \uC2A4\uD0AC \uB8E8\uD2B8 \uACBD\uB85C");
      const row = containerEl.createDiv({ cls: "vault-search-skill-add-row" });
      row.appendChild(pathInput);
      row.createEl("button", { text: "\uD655\uC778", attr: { type: "button" } }).addEventListener("click", () => {
        const value = pathInput.value.trim().replace(/\\/g, "/");
        if (!value) return;
        const id = `custom-${Date.now().toString(36)}`;
        draft.skillRoots = [
          ...draft.skillRoots || [],
          { id, path: value, enabled: true }
        ];
        row.remove();
        owner.settingTab?.display();
      });
    })
  );
  new import_obsidian6.Setting(containerEl).setName("\uB2E4\uC2DC \uAC80\uC0C9").setDesc("\uBC31\uC5D4\uB4DC\uC758 \uC2A4\uD0AC \uB808\uC9C0\uC2A4\uD2B8\uB9AC\uB97C \uB2E4\uC2DC \uC2A4\uCE94\uD569\uB2C8\uB2E4.").addButton(
    (button) => button.setButtonText("\uAC80\uC0C9").onClick(async () => {
      try {
        const status = await owner.rescanSkills();
        renderStatus(status);
        new import_obsidian6.Notice("\uC2A4\uD0AC \uD0D0\uC0C9\uC744 \uC644\uB8CC\uD588\uC2B5\uB2C8\uB2E4.", 4e3);
      } catch (error) {
        new import_obsidian6.Notice(error instanceof Error ? error.message : String(error), 8e3);
      }
    })
  );
}
function renderRoots(container, owner, draft) {
  const suggestionIds = new Set(PROJECT_ROOT_SUGGESTIONS.map((s) => s.id));
  for (const suggestion of PROJECT_ROOT_SUGGESTIONS) {
    const existing = (draft.skillRoots || []).find(
      (root) => root.id === suggestion.id || root.path === suggestion.path
    );
    const setting = new import_obsidian6.Setting(container).setName(suggestion.label).setDesc(
      existing ? existing.enabled ? "\uC0AC\uC6A9 \uC911" : "\uBE44\uD65C\uC131" : "\uBC1C\uACAC\uB41C \uD504\uB85C\uC81D\uD2B8 \uC2A4\uD0AC \uB8E8\uD2B8"
    );
    if (existing) {
      setting.addToggle(
        (toggle) => toggle.setValue(existing.enabled).onChange((value) => {
          existing.enabled = value;
          draft.skillRoots = [...draft.skillRoots || []];
          owner.settingTab?.display();
        })
      ).addButton(
        (button) => button.setButtonText("\uC81C\uAC70").onClick(() => {
          draft.skillRoots = (draft.skillRoots || []).filter(
            (entry) => entry.id !== existing.id
          );
          owner.settingTab?.display();
        })
      );
    } else {
      setting.addButton(
        (button) => button.setButtonText("\uD504\uB85C\uC81D\uD2B8 \uC2A4\uD0AC \uC0AC\uC6A9").onClick(() => {
          draft.skillRoots = [
            ...draft.skillRoots || [],
            {
              id: suggestion.id,
              path: suggestion.path,
              enabled: true
            }
          ];
          owner.settingTab?.display();
        })
      );
    }
  }
  for (const root of draft.skillRoots || []) {
    if (suggestionIds.has(root.id)) continue;
    if (PROJECT_ROOT_SUGGESTIONS.some((s) => s.path === root.path)) continue;
    new import_obsidian6.Setting(container).setName(root.path).setDesc(root.enabled ? "\uD65C\uC131" : "\uBE44\uD65C\uC131").addToggle(
      (toggle) => toggle.setValue(root.enabled).onChange((value) => {
        root.enabled = value;
        draft.skillRoots = [...draft.skillRoots || []];
      })
    ).addButton(
      (button) => button.setButtonText("\uC81C\uAC70").onClick(() => {
        draft.skillRoots = (draft.skillRoots || []).filter(
          (entry) => entry.id !== root.id
        );
        owner.settingTab?.display();
      })
    );
  }
}
function renderCatalog(container, owner, draft, status) {
  container.empty();
  if (!status.skills.length) {
    container.createEl("div", {
      cls: "setting-item-description",
      text: "\uBC1C\uACAC\uB41C \uC2A4\uD0AC\uC774 \uC5C6\uC2B5\uB2C8\uB2E4. SKILL.md\uAC00 \uD3EC\uD568\uB41C \uD3F4\uB354\uB97C \uB8E8\uD2B8\uB85C \uCD94\uAC00\uD558\uC138\uC694."
    });
    return;
  }
  const selected = new Set(draft.enabledSkills || []);
  container.createEl("div", {
    cls: "setting-item-description",
    text: `${selected.size}/${status.skills.length}\uAC1C \uC120\uD0DD \xB7 \uC120\uD0DD\uD558\uC9C0 \uC54A\uC740 \uC2A4\uD0AC\uC740 \uBAA8\uB378\uC5D0 \uB178\uCD9C\uB418\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.`
  });
  const actions = container.createDiv({ cls: "vault-search-skill-catalog-actions" });
  const selectAll = actions.createEl("button", {
    text: "\uBAA8\uB450 \uC120\uD0DD",
    attr: { type: "button" }
  });
  selectAll.addEventListener("click", () => {
    draft.enabledSkills = status.skills.map((skill) => skill.id);
    owner.settingTab?.display();
  });
  const clearAll = actions.createEl("button", {
    text: "\uBAA8\uB450 \uD574\uC81C",
    attr: { type: "button" }
  });
  clearAll.addEventListener("click", () => {
    draft.enabledSkills = [];
    owner.settingTab?.display();
  });
  for (const skill of status.skills) {
    const setting = new import_obsidian6.Setting(container).setName(skill.name).setDesc(`${skill.description || "(\uC124\uBA85 \uC5C6\uC74C)"}`);
    setting.addToggle(
      (toggle) => toggle.setValue(selected.has(skill.id)).onChange((value) => {
        const next = new Set(draft.enabledSkills || []);
        if (value) next.add(skill.id);
        else next.delete(skill.id);
        draft.enabledSkills = [...next];
      })
    );
  }
}

// src/settings-tab.ts
var VaultSearchSettingTab = class extends import_obsidian7.PluginSettingTab {
  constructor(owner) {
    super(owner.app, owner);
    this.owner = owner;
  }
  activeTab = "general";
  providerModelSelections = {};
  modelSelectionOpSeq = 0;
  latestModelSelectionOp = {};
  favoriteOpSeq = 0;
  latestFavoriteOp = {};
  /** Status card created by display(); updated in place on backend events so
   *  the tab never re-renders (which would reset the scroll position) while
   *  the user is editing settings. */
  statusEls = null;
  /** Refresh only the status card (no full re-render). */
  updateBackendStatus(status) {
    const els = this.statusEls;
    if (!els || !els.root.isConnected) return;
    this.paintStatus(status);
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("vault-search-settings");
    const tabs = containerEl.createDiv({ cls: "vault-search-settings-tabs" });
    const panels = {
      general: containerEl.createDiv({ cls: "vault-search-settings-panel" }),
      answer: containerEl.createDiv({ cls: "vault-search-settings-panel" }),
      agent: containerEl.createDiv({ cls: "vault-search-settings-panel" }),
      search: containerEl.createDiv({ cls: "vault-search-settings-panel" })
    };
    const labels = {
      general: "\uC77C\uBC18",
      answer: "AI \uB2F5\uBCC0",
      agent: "API \uC5D0\uC774\uC804\uD2B8",
      search: "\uAC80\uC0C9\xB7\uB7F0\uD0C0\uC784"
    };
    const buttons = /* @__PURE__ */ new Map();
    const updateActive = () => {
      for (const tab of Object.keys(panels)) {
        panels[tab].toggleClass("is-active", tab === this.activeTab);
        buttons.get(tab)?.toggleClass("is-active", tab === this.activeTab);
      }
    };
    for (const tab of Object.keys(labels)) {
      const button = tabs.createEl("button", {
        text: labels[tab],
        cls: "vault-search-settings-tab",
        attr: { type: "button" }
      });
      button.addEventListener("click", () => {
        this.activeTab = tab;
        updateActive();
      });
      buttons.set(tab, button);
    }
    this.renderGeneral(panels.general);
    this.renderAnswer(panels.answer);
    this.renderAgent(panels.agent);
    this.renderSearch(panels.search);
    updateActive();
  }
  renderGeneral(parent) {
    const status = this.owner.backend?.status || { state: "stopped" };
    this.heading(parent, "\uC778\uB371\uC2A4");
    this.renderStatusCard(parent, status);
    new import_obsidian7.Setting(parent).setName("\uC804\uCCB4 \uC7AC\uAD6C\uCD95").setDesc("\uC778\uB371\uC2A4\uB97C \uCC98\uC74C\uBD80\uD130 \uB2E4\uC2DC \uB9CC\uB4ED\uB2C8\uB2E4.").addButton(
      (button) => button.setButtonText("\uC7AC\uAD6C\uCD95...").setWarning().onClick(() => {
        void this.owner.rebuildAll().catch((error) => this.showError(error));
      })
    );
    new import_obsidian7.Setting(parent).setName("\uC11C\uBE44\uC2A4 \uC81C\uC5B4").setDesc(
      "\uC124\uC815 \uBCC0\uACBD\uC740 \uC785\uB825 \uD6C4 \uC790\uB3D9\uC73C\uB85C \uC800\uC7A5\xB7\uC801\uC6A9\uB429\uB2C8\uB2E4 (\uC57D 1\uCD08). \uBAA8\uB378\uC740 \uC774 \uBCFC\uD2B8\uC5D0\uC11C\uB9CC \uC0C1\uC8FC\uD569\uB2C8\uB2E4."
    ).addButton(
      (button) => button.setButtonText("\uC2DC\uC791").onClick(async () => {
        try {
          await this.owner.startBackend();
        } catch (error) {
          this.showError(error);
        }
      })
    ).addButton(
      (button) => button.setButtonText("\uC911\uC9C0").onClick(() => {
        void this.owner.stopBackend().catch((error) => this.showError(error));
      })
    );
    new import_obsidian7.Setting(parent).setName("\uC778\uB371\uC2A4 \uAD00\uB9AC").setDesc("\uBC94\uC704\uB97C \uD655\uC778\uD558\uAC70\uB098 \uBCA1\uD130\uB9CC \uB2E4\uC2DC \uB9CC\uB4ED\uB2C8\uB2E4.").addButton(
      (button) => button.setButtonText("\uBC94\uC704 \uBBF8\uB9AC\uBCF4\uAE30").onClick(async () => {
        try {
          const result = await this.owner.previewScope();
          new import_obsidian7.Notice(`\uAC80\uC0C9 \uB300\uC0C1: ${result.count}\uAC1C \uD30C\uC77C`);
        } catch (error) {
          this.showError(error);
        }
      })
    ).addButton(
      (button) => button.setButtonText("\uC815\uBC00 \uB300\uC870").onClick(async () => {
        try {
          await this.owner.reconcile("strict");
        } catch (error) {
          this.showError(error);
        }
      })
    ).addButton(
      (button) => button.setButtonText("\uBCA1\uD130 \uC7AC\uAD6C\uCD95").onClick(async () => {
        try {
          await this.owner.rebuildVectors();
        } catch (error) {
          this.showError(error);
        }
      })
    );
    const install = this.owner.backendInstall;
    const backendStateText = install.expected ? install.installed ? install.version === install.expected ? `\uC124\uCE58\uB428 (v${install.version}, \uCD5C\uC2E0)` : `\uC124\uCE58\uB428 (v${install.version}) \u2014 \uD50C\uB7EC\uADF8\uC778 v${install.expected}\uC640 \uBD88\uC77C\uCE58` : "\uBBF8\uC124\uCE58" : "\uD655\uC778 \uC911\u2026";
    new import_obsidian7.Setting(parent).setName("Python \uBC31\uC5D4\uB4DC").setDesc(
      `\uD604\uC7AC \uC0C1\uD0DC: ${backendStateText}. BRAT \uC124\uCE58\uB294 main.js/manifest/styles.css\uB9CC \uB123\uC73C\uBBC0\uB85C, \uBC31\uC5D4\uB4DC\uB294 GitHub \uB9B4\uB9AC\uC2A4\uC5D0\uC11C \uC790\uB3D9\uC73C\uB85C \uBC1B\uC2B5\uB2C8\uB2E4. \uC774 \uBC84\uD2BC\uC73C\uB85C \uB2E4\uC2DC \uBC1B\uAC70\uB098 \uBC84\uC804\uC744 \uB9DE\uCDA5\uB2C8\uB2E4.`
    ).addButton(
      (button) => button.setButtonText("\uBC31\uC5D4\uB4DC \uC124\uCE58/\uBCF5\uAD6C").onClick(async () => {
        try {
          await this.owner.provisionBackend();
        } catch (error) {
          this.showError(error);
        }
      })
    );
  }
  renderAnswer(parent) {
    const draft = this.owner.draftSettings;
    this.heading(parent, "AI Vault \uB2F5\uBCC0");
    new import_obsidian7.Setting(parent).setName("\uB2F5\uBCC0 provider").setDesc(
      "\uAC80\uC0C9 \uADFC\uAC70\uB9CC provider\uC5D0 \uC804\uB2EC\uD569\uB2C8\uB2E4. API key\uB294 \uD50C\uB7EC\uADF8\uC778\uC5D0 \uC800\uC7A5\uD558\uC9C0 \uC54A\uACE0 sidecar\uAC00 \uD658\uACBD\uBCC0\uC218\uC5D0\uC11C \uC77D\uC2B5\uB2C8\uB2E4."
    ).addDropdown((dropdown) => {
      for (const [id, provider] of Object.entries(LLM_PROVIDER_DEFAULTS))
        dropdown.addOption(id, provider.name);
      dropdown.setValue(draft.answerProvider).onChange((value) => {
        const previousProvider = draft.answerProvider;
        this.providerModelSelections[previousProvider] = draft.answerModel;
        draft.answerProvider = value;
        draft.answerModel = chooseProviderModel(
          this.owner.getProviderModels(draft.answerProvider),
          this.providerModelSelections[draft.answerProvider],
          ""
        );
        this.providerModelSelections[draft.answerProvider] = draft.answerModel;
        if (draft.answerReasoningEffort !== "auto" && !reasoningEffortLevels(
          draft.answerProvider,
          draft.answerModel
        ).includes(draft.answerReasoningEffort)) {
          draft.answerReasoningEffort = "auto";
        }
        this.display();
      });
    });
    const answerProvider = LLM_PROVIDER_DEFAULTS[draft.answerProvider];
    const savedApiKey = this.owner.getProviderApiKey(draft.answerProvider);
    let apiKeyInput = null;
    new import_obsidian7.Setting(parent).setName(`API \uD0A4 (${answerProvider.name})`).setDesc(
      savedApiKey ? "Obsidian \uBCF4\uC548 \uC800\uC7A5\uC18C\uC5D0 \uC800\uC7A5\uB428. \uD14C\uC2A4\uD2B8\uB85C \uC720\uD6A8\uC131\uC744 \uD655\uC778\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4." : "Obsidian \uBCF4\uC548 \uC800\uC7A5\uC18C\uC5D0 \uC800\uC7A5\uD569\uB2C8\uB2E4"
    ).addText((text) => {
      text.inputEl.type = "password";
      text.setPlaceholder(
        savedApiKey ? "\uC800\uC7A5\uB41C \uD0A4\uB97C \uAD50\uCCB4\uD558\uB824\uBA74 \uC785\uB825" : `${answerProvider.env} \uC785\uB825`
      );
      apiKeyInput = text.inputEl;
      return text;
    }).addButton(
      (button) => button.setButtonText("\uD14C\uC2A4\uD2B8").onClick(async () => {
        const targetProvider = draft.answerProvider;
        const targetProviderInfo = LLM_PROVIDER_DEFAULTS[targetProvider];
        const key = apiKeyInput?.value.trim() || savedApiKey || "";
        if (!key) {
          new import_obsidian7.Notice("\uC800\uC7A5\uB41C \uD0A4\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.");
          return;
        }
        button.setDisabled(true);
        try {
          const probe = await validateProviderApiKey(targetProvider, key);
          let message;
          if (probe.status === "valid") {
            message = `${targetProviderInfo.name} \uD0A4\uAC00 \uC720\uD6A8\uD569\uB2C8\uB2E4.`;
          } else if (probe.status === "invalid") {
            message = `${targetProviderInfo.name}\uAC00 \uC774 \uD0A4\uB97C \uAC70\uBD80\uD588\uC2B5\uB2C8\uB2E4. \uD0A4\uB97C \uB2E4\uC2DC \uD655\uC778\uD574 \uC8FC\uC138\uC694.`;
          } else if (probe.status === "rejected") {
            message = `${targetProviderInfo.name} \uAC8C\uC774\uD2B8\uC6E8\uC774\uAC00 \uC694\uCCAD\uC744 \uAC70\uBD80\uD588\uC2B5\uB2C8\uB2E4: ${probe.detail}. \uD0A4 \uC790\uCCB4\uB294 \uC720\uD6A8\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4(\uBAA8\uB378/\uB9AC\uC804/\uC138\uC158 \uC124\uC815 \uD655\uC778). \uC800\uC7A5\uC740 \uAC00\uB2A5\uD569\uB2C8\uB2E4.`;
          } else {
            message = `${targetProviderInfo.name} \uD0A4 \uC778\uC99D\uC744 \uD655\uC778\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4 (\uB124\uD2B8\uC6CC\uD06C/provider \uC0C1\uD0DC). \uC800\uC7A5\uC740 \uAC00\uB2A5\uD569\uB2C8\uB2E4.`;
          }
          new import_obsidian7.Notice(message, 8e3);
        } catch (error) {
          this.showError(error);
        } finally {
          button.setDisabled(false);
        }
      })
    ).addButton(
      (button) => button.setButtonText("\uC800\uC7A5").setCta().onClick(async () => {
        const targetProvider = draft.answerProvider;
        const targetProviderInfo = LLM_PROVIDER_DEFAULTS[targetProvider];
        const value = apiKeyInput?.value.trim() || "";
        if (!value) {
          new import_obsidian7.Notice("\uC800\uC7A5\uD560 API \uD0A4\uB97C \uC785\uB825\uD574 \uC8FC\uC138\uC694.");
          return;
        }
        try {
          await this.owner.saveProviderApiKey(targetProvider, value);
          new import_obsidian7.Notice(`${targetProviderInfo.name} API \uD0A4\uB97C \uC800\uC7A5\uD588\uC2B5\uB2C8\uB2E4.`);
          this.display();
        } catch (error) {
          this.showError(error);
        }
      })
    ).addButton(
      (button) => button.setButtonText("\uC0AD\uC81C").onClick(async () => {
        const targetProvider = draft.answerProvider;
        const targetProviderInfo = LLM_PROVIDER_DEFAULTS[targetProvider];
        try {
          await this.owner.saveProviderApiKey(targetProvider, "");
          new import_obsidian7.Notice(`${targetProviderInfo.name} API \uD0A4\uB97C \uC0AD\uC81C\uD588\uC2B5\uB2C8\uB2E4.`);
          this.display();
        } catch (error) {
          this.showError(error);
        }
      })
    );
    const fetchedModels = this.owner.getProviderModels(draft.answerProvider);
    let modelOptions = fetchedModels;
    if (draft.answerModel && !modelOptions.includes(draft.answerModel)) {
      modelOptions = [draft.answerModel, ...modelOptions];
    }
    const favorites = Array.isArray(draft.favoriteAnswerModels) ? [...draft.favoriteAnswerModels] : [];
    const modelSetting = new import_obsidian7.Setting(parent).setName("\uB2F5\uBCC0 \uBAA8\uB378").setDesc(
      fetchedModels.length ? `${fetchedModels.length}\uAC1C \uBAA8\uB378\uC744 \uD655\uC778\uD588\uC2B5\uB2C8\uB2E4. \uBAA8\uB378\uC744 \uD074\uB9AD\uD574 \uC120\uD0DD\uD558\uACE0, \u2605\uB85C \uC990\uACA8\uCC3E\uAE30\uB97C \uC9C0\uC815\uD558\uC138\uC694. \uC990\uACA8\uCC3E\uAE30 \uBAA8\uB378\uC740 \uBAA8\uB4E0 provider\uC5D0\uC11C \uBAA8\uC544\uC838 AI Vault Search \uD328\uB110\uC758 \uBAA8\uB378 \uC120\uD0DD\uC5D0 \uD45C\uC2DC\uB429\uB2C8\uB2E4.` : `\uBA3C\uC800 \uBAA8\uB378 \uCD5C\uC2E0\uD654\uB97C \uB20C\uB7EC \uC120\uD0DD\uC9C0\uB97C \uAC00\uC838\uC624\uC138\uC694. \uC120\uD0DD\uD558\uAE30 \uC804\uC5D0\uB294 \uBAA8\uB378\uC774 \uC9C0\uC815\uB418\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.`
    ).setClass("vault-search-model-setting");
    const modelList = modelSetting.controlEl.createDiv({
      cls: "vault-search-model-list"
    });
    const renderModelList = () => {
      modelList.empty();
      if (!modelOptions.length) {
        modelList.createEl("div", {
          cls: "vault-search-model-empty",
          text: "\uC120\uD0DD\uB41C \uBAA8\uB378\uC774 \uC5C6\uC2B5\uB2C8\uB2E4. \uC704 \uBAA9\uB85D\uC5D0\uC11C \uBAA8\uB378\uC744 \uC120\uD0DD\uD558\uC138\uC694."
        });
      }
      for (const model of modelOptions) {
        const row = modelList.createDiv({ cls: "vault-search-model-row" });
        row.toggleClass("is-selected", model === draft.answerModel);
        const name = row.createEl("button", {
          cls: "vault-search-model-name",
          text: model,
          attr: { type: "button", title: model }
        });
        name.addEventListener("click", async () => {
          name.disabled = true;
          const targetProvider = draft.answerProvider;
          const targetModel = model;
          const prevModel = draft.answerModel;
          const prevSelection = this.providerModelSelections[targetProvider];
          const opId = ++this.modelSelectionOpSeq;
          this.latestModelSelectionOp[targetProvider] = opId;
          draft.answerModel = targetModel;
          this.providerModelSelections[targetProvider] = targetModel;
          renderModelList();
          try {
            await this.owner.setAnswerModel(targetProvider, targetModel, {
              notify: false
            });
          } catch (error) {
            const isLatest = this.latestModelSelectionOp[targetProvider] === opId;
            const matchesDraft = draft.answerProvider === targetProvider && draft.answerModel === targetModel;
            const matchesSelection = this.providerModelSelections[targetProvider] === targetModel;
            if (isLatest && matchesDraft && matchesSelection) {
              draft.answerModel = prevModel;
              this.providerModelSelections[targetProvider] = prevSelection;
              renderModelList();
            } else if (isLatest && matchesSelection) {
              this.providerModelSelections[targetProvider] = prevSelection;
            }
            this.showError(error);
          }
        });
        if (model === draft.answerModel && !fetchedModels.includes(model)) {
          row.createEl("span", {
            cls: "vault-search-model-current",
            text: "(\uD604\uC7AC \uC124\uC815)"
          });
        }
        const starred = favorites.some(
          (favorite) => favorite.provider === draft.answerProvider && favorite.model === model
        );
        const star = row.createEl("button", {
          cls: "vault-search-model-star",
          text: starred ? "\u2605" : "\u2606",
          attr: {
            type: "button",
            "aria-label": starred ? "\uC990\uACA8\uCC3E\uAE30\uC5D0\uC11C \uC81C\uAC70" : "\uC990\uACA8\uCC3E\uAE30\uB85C \uC9C0\uC815",
            title: starred ? "\uC990\uACA8\uCC3E\uAE30\uC5D0\uC11C \uC81C\uAC70" : "\uC990\uACA8\uCC3E\uAE30\uB85C \uC9C0\uC815"
          }
        });
        star.toggleClass("is-favorite", starred);
        star.addEventListener("click", async () => {
          star.disabled = true;
          const targetProvider = draft.answerProvider;
          const targetModel = model;
          const opKey = `${targetProvider}::${targetModel}`;
          const opId = ++this.favoriteOpSeq;
          this.latestFavoriteOp[opKey] = opId;
          const prevFavorites = Array.isArray(draft.favoriteAnswerModels) ? draft.favoriteAnswerModels.map((f) => ({ ...f })) : [];
          const exists = prevFavorites.some(
            (f) => f.provider === targetProvider && f.model === targetModel
          );
          const desiredFavorite = !exists;
          const optimisticFavorites = desiredFavorite ? [
            ...prevFavorites,
            { provider: targetProvider, model: targetModel }
          ] : prevFavorites.filter(
            (f) => !(f.provider === targetProvider && f.model === targetModel)
          );
          draft.favoriteAnswerModels = optimisticFavorites.map((f) => ({
            ...f
          }));
          favorites.length = 0;
          favorites.push(...optimisticFavorites.map((f) => ({ ...f })));
          renderModelList();
          try {
            await this.owner.toggleFavoriteModel(
              targetProvider,
              targetModel,
              desiredFavorite
            );
            const isLatest = this.latestFavoriteOp[opKey] === opId;
            if (isLatest) {
              const latestSaved = Array.isArray(
                this.owner.settings.favoriteAnswerModels
              ) ? this.owner.settings.favoriteAnswerModels.map((f) => ({
                ...f
              })) : [];
              draft.favoriteAnswerModels = latestSaved.map((f) => ({ ...f }));
              favorites.length = 0;
              favorites.push(...latestSaved.map((f) => ({ ...f })));
              if (draft.answerProvider === targetProvider) {
                renderModelList();
              }
            }
          } catch (error) {
            const isLatest = this.latestFavoriteOp[opKey] === opId;
            const currentDraftFavs = draft.favoriteAnswerModels || [];
            const isOptimisticMatch = currentDraftFavs.length === optimisticFavorites.length && optimisticFavorites.every(
              (opt) => currentDraftFavs.some(
                (cur) => cur.provider === opt.provider && cur.model === opt.model
              )
            );
            if (isLatest && isOptimisticMatch) {
              draft.favoriteAnswerModels = prevFavorites.map((f) => ({
                ...f
              }));
              favorites.length = 0;
              favorites.push(...prevFavorites.map((f) => ({ ...f })));
              if (draft.answerProvider === targetProvider) {
                renderModelList();
              }
            }
            this.showError(error);
          }
        });
      }
    };
    renderModelList();
    modelSetting.addButton(
      (button) => button.setButtonText("\uBAA8\uB378 \uCD5C\uC2E0\uD654").onClick(async () => {
        button.setDisabled(true);
        const targetProvider = draft.answerProvider;
        const targetProviderInfo = LLM_PROVIDER_DEFAULTS[targetProvider];
        try {
          const models = await this.owner.fetchProviderModels(targetProvider);
          await this.owner.setProviderModels(targetProvider, models);
          this.providerModelSelections[targetProvider] = draft.answerProvider === targetProvider ? draft.answerModel : this.providerModelSelections[targetProvider] || "";
          new import_obsidian7.Notice(
            models.length ? `${targetProviderInfo.name}: \uC120\uD0DD \uAC00\uB2A5\uD55C \uBAA8\uB378 ${models.length}\uAC1C\uB97C \uD655\uC778\uD588\uC2B5\uB2C8\uB2E4.` : targetProvider === "openai" ? "OpenAI API\uAC00 \uC120\uD0DD \uAC00\uB2A5\uD55C \uCC44\uD305 \uBAA8\uB378\uC744 \uBC18\uD658\uD558\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4. API \uD0A4\uC758 \uBAA8\uB378 \uAD8C\uD55C\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694." : `${targetProviderInfo.name}: \uC120\uD0DD \uAC00\uB2A5\uD55C \uBAA8\uB378\uC744 \uCC3E\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. API \uD0A4\uC758 \uBAA8\uB378 \uAD8C\uD55C\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.`
          );
          if (draft.answerProvider === targetProvider) {
            this.display();
          }
        } catch (error) {
          this.showError(error);
        } finally {
          button.setDisabled(false);
        }
      })
    );
    new import_obsidian7.Setting(parent).setName("\uB2F5\uBCC0 context \uBB38\uC790 \uC218").setDesc("8,000~32,000\uC790").addText(
      (text) => text.setValue(String(draft.answerMaxContextChars)).onChange((value) => {
        draft.answerMaxContextChars = Math.max(
          8e3,
          Math.min(
            32e3,
            this.nonnegativeNumber(value, draft.answerMaxContextChars)
          )
        );
      })
    );
    new import_obsidian7.Setting(parent).setName("\uB2F5\uBCC0 \uCD9C\uB825 \uD1A0\uD070").setDesc("128~8,000 \uD1A0\uD070").addText(
      (text) => text.setValue(String(draft.answerMaxOutputTokens)).onChange((value) => {
        draft.answerMaxOutputTokens = Math.max(
          128,
          Math.min(
            8e3,
            this.nonnegativeNumber(value, draft.answerMaxOutputTokens)
          )
        );
      })
    );
    new import_obsidian7.Setting(parent).setName("\uB2F5\uBCC0 timeout (\uCD08)").setDesc("provider \uC694\uCCAD timeout\uC740 \uCD5C\uB300 120\uCD08\uC785\uB2C8\uB2E4.").addText(
      (text) => text.setValue(String(draft.answerTimeoutSeconds)).onChange((value) => {
        draft.answerTimeoutSeconds = Math.max(
          5,
          Math.min(
            120,
            this.nonnegativeNumber(value, draft.answerTimeoutSeconds)
          )
        );
      })
    );
    new import_obsidian7.Setting(parent).setName("\uB525 \uB2F5\uBCC0 \uC870\uC0AC \uD69F\uC218").setDesc(
      "1~30\uD68C. \uD55C\uB3C4\uC5D0 \uB3C4\uB2EC\uD558\uBA74 \uACC4\uC18D \uC870\uC0AC\uD560\uC9C0 \uC9C0\uAE08\uAE4C\uC9C0 \uBAA8\uC740 \uC790\uB8CC\uB85C \uB2F5\uBCC0\uD560\uC9C0 \uBB3B\uC2B5\uB2C8\uB2E4."
    ).addText(
      (text) => text.setValue(String(draft.answerDeepMaxTurns)).onChange((value) => {
        draft.answerDeepMaxTurns = Math.max(
          1,
          Math.min(
            30,
            this.nonnegativeNumber(value, draft.answerDeepMaxTurns)
          )
        );
      })
    );
    new import_obsidian7.Setting(parent).setName("\uD134\uB2F9 \uB3C4\uAD6C \uD638\uCD9C \uC218").setDesc("1~16\uAC1C. \uD55C \uC870\uC0AC \uD134\uC5D0\uC11C \uC2E4\uD589\uD560 \uCD5C\uB300 \uB3C4\uAD6C \uD638\uCD9C \uC218\uC785\uB2C8\uB2E4.").addText(
      (text) => text.setValue(String(draft.answerDeepMaxToolCallsPerTurn)).onChange((value) => {
        draft.answerDeepMaxToolCallsPerTurn = Math.max(
          1,
          Math.min(
            16,
            this.nonnegativeNumber(
              value,
              draft.answerDeepMaxToolCallsPerTurn
            )
          )
        );
      })
    );
    this.heading(parent, "AI Vault \uD788\uC2A4\uD1A0\uB9AC");
    new import_obsidian7.Setting(parent).setName("\uD788\uC2A4\uD1A0\uB9AC \uD3F4\uB354").setDesc(
      "\uB300\uD654\uAC00 \uB9C8\uD06C\uB2E4\uC6B4 \uB178\uD2B8\uB85C \uC800\uC7A5\uB418\uB294 \uBCFC\uD2B8 \uB0B4 \uACBD\uB85C\uC785\uB2C8\uB2E4. \uB178\uD2B8\uB294 \uC5B8\uC81C\uB4E0 \uC9C1\uC811 \uC77D\uACE0 \uD3B8\uC9D1\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uCC38\uACE0: \uD788\uC2A4\uD1A0\uB9AC \uB178\uD2B8\uB3C4 \uAC80\uC0C9 \uC778\uB371\uC2A4\uC5D0 \uD3EC\uD568\uB420 \uC218 \uC788\uC73C\uBBC0\uB85C \uC81C\uC678\uD558\uB824\uBA74 \uC81C\uC678 \uBAA9\uB85D\uC5D0 \uC774 \uD3F4\uB354\uB97C \uCD94\uAC00\uD558\uC138\uC694."
    ).addText(
      (text) => text.setPlaceholder("AI Vault Search/history").setValue(draft.historyFolder).onChange((value) => {
        draft.historyFolder = value.trim() || "AI Vault Search/history";
      })
    );
    new import_obsidian7.Setting(parent).setName("\uC790\uB3D9 \uC800\uC7A5").setDesc("\uB2F5\uBCC0\uC774 \uC644\uB8CC\uB420 \uB54C\uB9C8\uB2E4 \uD604\uC7AC \uB300\uD654\uB97C \uD788\uC2A4\uD1A0\uB9AC\uC5D0 \uC790\uB3D9 \uC800\uC7A5\uD569\uB2C8\uB2E4.").addToggle(
      (toggle) => toggle.setValue(draft.historyAutosave).onChange((value) => {
        draft.historyAutosave = value;
      })
    );
    new import_obsidian7.Setting(parent).setName("\uCD5C\uB300 \uBCF4\uC874 \uAC1C\uC218").setDesc("\uBCF4\uAD00\uD560 \uD788\uC2A4\uD1A0\uB9AC \uB178\uD2B8 \uC218\uC785\uB2C8\uB2E4. 0\uC774\uBA74 \uBB34\uC81C\uD55C\uC73C\uB85C \uBCF4\uAD00\uD569\uB2C8\uB2E4.").addText(
      (text) => text.setValue(String(draft.historyMaxEntries)).onChange((value) => {
        draft.historyMaxEntries = this.nonnegativeNumber(
          value,
          draft.historyMaxEntries
        );
      })
    );
  }
  renderAgent(parent) {
    const draft = this.owner.draftSettings;
    const agent = this.owner.agentIntegration;
    new import_obsidian7.Setting(parent).setName("\uC5D0\uC774\uC804\uD2B8 \uD1B5\uD569").setDesc(
      "AI \uC5D0\uC774\uC804\uD2B8(Claude Code, Codex, Antigravity, OpenCode \uB4F1)\uAC00 \uC774 \uBCFC\uD2B8\uC5D0\uC11C vault-search\uB97C \uC0AC\uC6A9\uD558\uB3C4\uB85D \uB3D5\uC2B5\uB2C8\uB2E4. \uADDC\uCE59 \uD30C\uC77C\uC744 \uBCC4\uB3C4 \uC2DC\uC2A4\uD15C\uC73C\uB85C \uAD00\uB9AC\uD55C\uB2E4\uBA74 '\uB798\uD37C \uC124\uCE58/\uAC31\uC2E0'\uC73C\uB85C search.ps1\uB9CC \uC124\uCE58\uD558\uACE0, '\uADDC\uCE59 \uBCF5\uC0AC'\uB85C \uADDC\uCE59 \uB0B4\uC6A9\uC744 \uD074\uB9BD\uBCF4\uB4DC\uC5D0 \uBCF5\uC0AC\uD574 \uC9C1\uC811 \uCD94\uAC00\uD558\uC138\uC694. '\uC9C1\uC811 \uC124\uCE58'\uB294 \uBCFC\uD2B8\uC758 AGENTS.md, CLAUDE.md, \uC2A4\uD0AC, \uB798\uD37C\uB97C \uD55C \uBC88\uC5D0 \uC124\uCE58\uD569\uB2C8\uB2E4(\uAE30\uC874 \uAC80\uC0C9 \uC9C0\uC2DC\uAC00 \uC788\uC73C\uBA74 \uC790\uB3D9\uC73C\uB85C \uAC74\uB108\uB700). " + (agent ? this.agentStatusText(agent) : "\uC0C1\uD0DC \uD655\uC778 \uC911\u2026")
    ).addButton(
      (button) => button.setButtonText("\uB798\uD37C \uC124\uCE58/\uAC31\uC2E0").setTooltip("\uADDC\uCE59 \uD30C\uC77C\uC740 \uAC74\uB4DC\uB9AC\uC9C0 \uC54A\uACE0 search.ps1\uB9CC \uC124\uCE58/\uAC31\uC2E0\uD569\uB2C8\uB2E4.").setCta().onClick(async () => {
        try {
          const result = await this.owner.runSearchWrapperInstall();
          new import_obsidian7.Notice(wrapperInstallNotice(result), 8e3);
        } catch (error) {
          this.showError(error);
        }
      })
    ).addButton(
      (button) => button.setButtonText("\uADDC\uCE59 \uBCF5\uC0AC").setTooltip(
        "AGENTS.md/CLAUDE.md\uC5D0 \uC218\uB3D9\uC73C\uB85C \uB123\uC744 \uC218 \uC788\uB3C4\uB85D \uB9C8\uCEE4 \uC5C6\uB294 \uADDC\uCE59 \uB9C8\uD06C\uB2E4\uC6B4\uC744 \uBCF5\uC0AC\uD569\uB2C8\uB2E4."
      ).onClick(async () => {
        try {
          await this.owner.copyAgentIntegrationRules();
        } catch (error) {
          this.showError(error);
        }
      })
    ).addButton(
      (button) => button.setButtonText("\uC9C1\uC811 \uC124\uCE58").setTooltip(
        "AGENTS.md, CLAUDE.md, \uC2A4\uD0AC, \uB798\uD37C\uB97C \uBCFC\uD2B8\uC5D0 \uC9C1\uC811 \uC124\uCE58/\uAC31\uC2E0\uD569\uB2C8\uB2E4."
      ).onClick(async () => {
        try {
          const result = await this.owner.runAgentIntegrationInstall();
          new import_obsidian7.Notice(agentIntegrationNotice(result), 8e3);
        } catch (error) {
          this.showError(error);
        }
      })
    );
    renderApiAgentSettings(parent, this.owner, draft);
    renderMcpSettings(parent, this.owner, draft);
    renderSkillSettings(parent, this.owner, draft);
  }
  renderSearch(parent) {
    const draft = this.owner.draftSettings;
    const status = this.owner.backend?.status || { state: "stopped" };
    this.heading(parent, "Compute");
    const device = new import_obsidian7.Setting(parent).setName("\uC5F0\uC0B0").setDesc(
      "\uC774 \uAE30\uAE30\uC5D0\uC11C \uC784\uBCA0\uB529 \uBAA8\uB378\uC774 \uC2E4\uD589\uB418\uB294 \uBC29\uC2DD\uC785\uB2C8\uB2E4. \uC790\uB3D9\uC740 GPU\uC640 \uAC80\uC99D\uB41C CUDA \uB7F0\uD0C0\uC784\uC774 \uC788\uC73C\uBA74 GPU\uB97C, \uC5C6\uC73C\uBA74 CPU\uB97C \uC0AC\uC6A9\uD569\uB2C8\uB2E4. \uBCF4\uD1B5\uC740 \uBC14\uAFC0 \uD544\uC694\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4."
    );
    this.addSegmented(
      device,
      [
        { value: "auto", label: "\uC790\uB3D9" },
        { value: "cpu", label: "CPU" },
        { value: "cuda", label: "CUDA" }
      ],
      draft.device,
      (value) => {
        draft.device = value;
        this.display();
      }
    );
    const engine = new import_obsidian7.Setting(parent).setName("\uC784\uBCA0\uB529 \uBC31\uC5D4\uB4DC").setDesc(
      "ONNX Runtime(\uAE30\uBCF8): \uC9C1\uC811 ONNX \uACBD\uB85C\uB85C \uC2DC\uC791\uC774 \uBE60\uB974\uACE0 \uC720\uD734 \uC2DC VRAM/RAM\uC744 \uD574\uC81C\uD569\uB2C8\uB2E4. GPU\uAC00 \uC788\uC73C\uBA74 TensorRT/CUDA\uB97C, \uC5C6\uC73C\uBA74 CPU\uB97C \uC790\uB3D9 \uC0AC\uC6A9\uD569\uB2C8\uB2E4. PyTorch: \uBC8C\uD06C \uC778\uB371\uC2F1\uC774 \uAC00\uC7A5 \uBE60\uB974\uC9C0\uB9CC \uC2DC\uC791\uC774 \uB290\uB9BD\uB2C8\uB2E4. \uBC31\uC5D4\uB4DC\uB97C \uBC14\uAFB8\uBA74 \uC2DC\uC791 \uC815\uCC45 \uAE30\uBCF8\uAC12\uB3C4 \uD568\uAED8 \uC870\uC815\uB429\uB2C8\uB2E4."
    );
    this.addSegmented(
      engine,
      [
        { value: "onnx", label: "ONNX Runtime" },
        { value: "pytorch", label: "PyTorch" }
      ],
      draft.engine,
      (value) => {
        const previous = draft.engine;
        draft.engine = value;
        if (draft.loadPolicy === defaultLoadPolicy(previous)) {
          draft.loadPolicy = defaultLoadPolicy(draft.engine);
        }
        this.display();
      }
    );
    const caps = status.capabilities;
    if (draft.engine === "onnx" && caps && caps.derived_model_available === false) {
      new import_obsidian7.Setting(parent).setName("ONNX \uD30C\uC0DD \uBAA8\uB378 \uC900\uBE44").setDesc(
        caps.model_available === false ? "e5-base \uBAA8\uB378 \uC2A4\uB0C5\uC0F7\uC774 \uB85C\uCEEC\uC5D0 \uC5C6\uC2B5\uB2C8\uB2E4. \uBA3C\uC800 intfloat/multilingual-e5-base\uB97C \uBC1B\uC544 \uC8FC\uC138\uC694." : "\uB85C\uCEEC \uC2A4\uB0C5\uC0F7\uC5D0 \uD30C\uC0DD \uD480\uB9C1 \uADF8\uB798\uD504(onnx/model-pooled-normalized.onnx)\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4. \uC0DD\uC131\uC744 \uC2E4\uD589\uD558\uBA74 ONNX \uC5D4\uC9C4\uC744 \uC0AC\uC6A9\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4."
      ).addButton((button) => {
        button.setButtonText("\uD30C\uC0DD \uBAA8\uB378 \uC0DD\uC131").setCta();
        if (caps.model_available === false) button.setDisabled(true);
        button.onClick(async () => {
          try {
            await this.owner.provisionOnnx();
          } catch (error) {
            this.showError(error);
          }
        });
      });
    }
    const providerOptions = [["auto", "\uC790\uB3D9"]];
    if (caps?.cuda_available !== false) providerOptions.push(["cuda", "CUDA"]);
    if (caps?.tensorrt_available !== false)
      providerOptions.push(["tensorrt", "TensorRT"]);
    const providerLabels = {
      auto: "\uC790\uB3D9",
      cuda: "CUDA",
      tensorrt: "TensorRT"
    };
    const providerValue = draft.provider;
    if (!providerOptions.some(([value]) => value === providerValue)) {
      const label = providerLabels[providerValue] || providerValue;
      const rejectedByCaps = caps !== void 0 && (providerValue === "cuda" && caps.cuda_available === false || providerValue === "tensorrt" && caps.tensorrt_available === false);
      providerOptions.push([
        providerValue,
        rejectedByCaps ? `${label} (\uD604\uC7AC \uB7F0\uD0C0\uC784\uC5D0\uC11C \uC0AC\uC6A9 \uBD88\uAC00)` : label
      ]);
    }
    const supported = caps ? [caps.cuda_available && "CUDA", caps.tensorrt_available && "TensorRT"].filter(Boolean).join(", ") || "CPU\uB9CC" : "\uC11C\uBE44\uC2A4 \uC2DC\uC791 \uD6C4 \uD655\uC778";
    new import_obsidian7.Setting(parent).setName("ONNX \uC2E4\uD589 \uC81C\uACF5\uC790 (provider)").setDesc(
      `CUDA \uC2E4\uD589 \uC2DC\uC5D0\uB9CC \uC801\uC6A9\uB429\uB2C8\uB2E4 (device=cuda \uB610\uB294 auto\uAC00 CUDA\uB85C \uD574\uC11D\uB420 \uB54C). \uC774 \uBA38\uC2E0 \uC9C0\uC6D0: ${supported}. auto\uB294 TensorRT\uAC00 \uC124\uCE58\uB418\uC5B4 \uC788\uC73C\uBA74 \uC6B0\uC120\uD558\uACE0, \uC544\uB2C8\uBA74 CUDA\uB85C \uD3F4\uBC31\uD569\uB2C8\uB2E4.`
    ).addDropdown((dropdown) => {
      for (const [value, label] of providerOptions)
        dropdown.addOption(value, label);
      dropdown.setValue(providerValue).setDisabled(draft.engine !== "onnx" || draft.device === "cpu").onChange((value) => {
        draft.provider = value;
      });
    });
    const cudaInstalled = caps?.cuda_available === true;
    new import_obsidian7.Setting(parent).setName("CUDA \uB7F0\uD0C0\uC784").setDesc(
      cudaInstalled ? "CUDA \uB7F0\uD0C0\uC784\uC774 \uC124\uCE58\uB418\uC5B4 \uC0AC\uC6A9 \uAC00\uB2A5\uD569\uB2C8\uB2E4. \uC7AC\uC124\uCE58\uAC00 \uD544\uC694\uD558\uBA74 \uB7F0\uD0C0\uC784 \uD3F4\uB354\uB97C \uC815\uB9AC\uD55C \uB4A4 \uB2E4\uC2DC \uC124\uCE58\uD558\uC138\uC694." : "NVIDIA GPU\uC6A9 PyTorch\uC640 onnxruntime-gpu\uB97C \uBCC4\uB3C4 \uC124\uCE58\uD569\uB2C8\uB2E4. \uC218 GB \uB2E4\uC6B4\uB85C\uB4DC\uC640 \uBCA1\uD130 \uC7AC\uAD6C\uCD95\uC73C\uB85C \uC218 \uBD84 \uC774\uC0C1 \uAC78\uB9B4 \uC218 \uC788\uC2B5\uB2C8\uB2E4."
    ).addButton((button) => {
      button.setButtonText(
        cudaInstalled ? "CUDA \uB7F0\uD0C0\uC784 \uC124\uCE58\uB428" : "CUDA \uB7F0\uD0C0\uC784 \uC124\uCE58"
      ).setDisabled(cudaInstalled).onClick(async () => {
        try {
          await this.owner.installCudaRuntime();
        } catch (error) {
          this.showError(error);
        }
      });
    });
    this.heading(parent, "\uC2DC\uC791\xB7\uBAA8\uB378");
    new import_obsidian7.Setting(parent).setName("\uC2DC\uC791 \uC815\uCC45").setDesc(
      "\uAE30\uBCF8\uAC12\uC740 \uC5D4\uC9C4\uC5D0 \uB530\uB77C \uC790\uB3D9 \uC870\uC815\uB429\uB2C8\uB2E4: ONNX\uB294 \uCCAB \uAC80\uC0C9 \uC2DC \uB85C\uB4DC, PyTorch\uB294 \uBCFC\uD2B8 \uC5F4 \uB54C \uB85C\uB4DC. \uC5EC\uAE30\uC11C \uC9C1\uC811 \uC120\uD0DD\uD558\uBA74 \uADF8 \uAC12\uC774 \uC720\uC9C0\uB429\uB2C8\uB2E4."
    ).addDropdown(
      (dropdown) => dropdown.addOption("vault-open", "\uBCFC\uD2B8\uB97C \uC5F4 \uB54C \uBAA8\uB378 \uB85C\uB4DC").addOption("first-search", "\uCCAB \uAC80\uC0C9 \uB54C \uBAA8\uB378 \uB85C\uB4DC").addOption("manual", "\uC218\uB3D9 \uC2DC\uC791").setValue(draft.loadPolicy).onChange((value) => {
        draft.loadPolicy = value;
        this.display();
      })
    );
    new import_obsidian7.Setting(parent).setName("\uC720\uD734 \uBAA8\uB378 \uC5B8\uB85C\uB4DC (\uCD08)").setDesc(
      "\uAE30\uBCF8\uAC12 300\uCD08. 0\uC774\uBA74 \uBE44\uD65C\uC131(\uB85C\uB4DC \uD6C4 \uC0C1\uC8FC). \uAC80\uC0C9\uC774 \uC5C6\uC73C\uBA74 \uC774 \uC2DC\uAC04 \uD6C4 \uBAA8\uB378\uC744 \uC5B8\uB85C\uB4DC\uD569\uB2C8\uB2E4. ONNX \uC5D4\uC9C4\uC740 ORT \uC138\uC158\uC744 \uD574\uC81C\uD574 VRAM/RAM\uC744 \uBC18\uD658\uD558\uACE0, \uB2E4\uC74C \uAC80\uC0C9 \uC2DC \uB2E4\uC2DC \uB85C\uB4DC\uD569\uB2C8\uB2E4. PyTorch \uC5D4\uC9C4\uC740 \uCC38\uC870\uB97C \uD574\uC81C\uD558\uB418 CUDA \uCE90\uC2DC\uB85C VRAM \uC77C\uBD80\uAC00 \uB0A8\uC744 \uC218 \uC788\uC2B5\uB2C8\uB2E4."
    ).addText(
      (text) => text.setValue(String(draft.modelIdleTimeoutSeconds)).onChange((value) => {
        draft.modelIdleTimeoutSeconds = this.nonnegativeNumber(
          value,
          draft.modelIdleTimeoutSeconds
        );
      })
    );
    const autoPython = isAutoPython(draft.pythonExecutable);
    new import_obsidian7.Setting(parent).setName("Python \uC2E4\uD589 \uD30C\uC77C").setDesc(
      "\uBE44\uC6CC\uB450\uBA74(\uB610\uB294 python) \uAD00\uB9AC\uD615 \uB7F0\uD0C0\uC784(venv)\uC744 \uC790\uB3D9\uC73C\uB85C \uCC3E\uC544 \uC124\uC815\uD569\uB2C8\uB2E4. \uC9C1\uC811 \uC785\uB825\uD558\uBA74 \uADF8 Python\uC744 \uC0AC\uC6A9\uD569\uB2C8\uB2E4. " + (autoPython ? "\uD604\uC7AC: \uC790\uB3D9 \uC120\uD0DD" : `\uD604\uC7AC: ${draft.pythonExecutable}`)
    ).addText(
      (text) => text.setValue(autoPython ? "" : draft.pythonExecutable).setPlaceholder("\uC790\uB3D9 (\uAD00\uB9AC\uD615 venv \uC6B0\uC120)").onChange((value) => {
        draft.pythonExecutable = value.trim() || "python";
      })
    );
    new import_obsidian7.Setting(parent).setName("\uC784\uBCA0\uB529 \uBAA8\uB378").addDropdown((dropdown) => {
      for (const [id, profile] of Object.entries(MODEL_PROFILES))
        dropdown.addOption(id, profile.name);
      dropdown.setValue(draft.modelProfile).onChange((id) => {
        const profile = MODEL_PROFILES[id];
        draft.modelProfile = id;
        if (id !== "custom" && profile) {
          draft.modelId = profile.modelId;
          draft.queryPrefix = profile.queryPrefix;
          draft.documentPrefix = profile.documentPrefix;
        }
        this.display();
      });
    });
    new import_obsidian7.Setting(parent).setName("\uBAA8\uB378 ID").setDesc(
      MODEL_PROFILES[draft.modelProfile]?.note || "Sentence Transformers \uBAA8\uB378 ID"
    ).addText(
      (text) => text.setValue(draft.modelId).onChange((value) => {
        draft.modelId = value.trim();
      })
    );
    new import_obsidian7.Setting(parent).setName("\uC784\uBCA0\uB529 \uC815\uADDC\uD654").addToggle(
      (toggle) => toggle.setValue(draft.normalizeEmbeddings).onChange((value) => {
        draft.normalizeEmbeddings = value;
      })
    );
    new import_obsidian7.Setting(parent).setName("Query prefix").addText(
      (text) => text.setValue(draft.queryPrefix).onChange((value) => {
        draft.queryPrefix = value;
      })
    );
    new import_obsidian7.Setting(parent).setName("Document prefix").addText(
      (text) => text.setValue(draft.documentPrefix).onChange((value) => {
        draft.documentPrefix = value;
      })
    );
    this.heading(parent, "\uC778\uB371\uC2A4 \uBC94\uC704");
    new import_obsidian7.Setting(parent).setName("Include globs").setDesc("\uBCFC\uD2B8 \uC0C1\uB300 \uACBD\uB85C, \uD55C \uC904\uC5D0 \uD558\uB098").setClass("vault-search-textarea").addTextArea((area) => {
      area.setValue(draft.includeGlobs.join("\n"));
      area.inputEl.rows = 7;
      area.onChange((value) => {
        draft.includeGlobs = this.lines(value);
      });
    });
    new import_obsidian7.Setting(parent).setName("Exclude globs").setDesc("\uBCFC\uD2B8 \uC0C1\uB300 \uACBD\uB85C, \uD55C \uC904\uC5D0 \uD558\uB098").setClass("vault-search-textarea").addTextArea((area) => {
      area.setValue(draft.excludeGlobs.join("\n"));
      area.inputEl.rows = 7;
      area.onChange((value) => {
        draft.excludeGlobs = this.lines(value);
      });
    });
    new import_obsidian7.Setting(parent).setName("\uC704\uD0A4 \uD3F4\uB354").setDesc(
      "\uD0C0\uC784\uB77C\uC778/\uAD00\uACC4 \uAC80\uC0C9\uC5D0\uC11C sources \uCC38\uC870\uB97C \uB530\uB77C\uAC00\uB294 \uC704\uD0A4 \uD3F4\uB354 \uBAA9\uB85D\uC785\uB2C8\uB2E4 (\uBCFC\uD2B8 \uC0C1\uB300 \uACBD\uB85C, \uD55C \uC904\uC5D0 \uD558\uB098). \uAE30\uBCF8\uAC12(5_Wiki/\u2026)\uC740 K_Notes \uBC30\uCE58\uC785\uB2C8\uB2E4. \uC704\uD0A4\uAC00 \uB2E4\uB978 \uD3F4\uB354\uC5D0 \uC788\uC73C\uBA74 \uC5EC\uAE30\uC11C \uC9C0\uC815\uD558\uACE0, \uC704\uD0A4\uAC00 \uC5C6\uC73C\uBA74 \uBE44\uC6CC \uB450\uBA74 \uD655\uC7A5\uC774 \uB3D9\uC791\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4."
    ).setClass("vault-search-textarea").addTextArea((area) => {
      area.setValue(draft.wikiFolders.join("\n"));
      area.inputEl.rows = 4;
      area.onChange((value) => {
        draft.wikiFolders = this.lines(value);
      });
    });
    this.heading(parent, "\uAC80\uC0C9");
    this.numericFields(
      parent,
      "\uCCAD\uD06C \uD06C\uAE30 / \uC624\uBC84\uB7A9",
      "\uAC12\uC744 \uBCC0\uACBD\uD558\uBA74 \uC804\uCCB4 \uC778\uB371\uC2A4 \uC7AC\uAD6C\uCD95\uC774 \uD544\uC694\uD569\uB2C8\uB2E4.",
      [
        {
          label: "\uD06C\uAE30",
          value: draft.chunkChars,
          set: (v) => {
            draft.chunkChars = v;
          }
        },
        {
          label: "\uC624\uBC84\uB7A9",
          value: draft.chunkOverlap,
          allowZero: true,
          set: (v) => {
            draft.chunkOverlap = v;
          }
        }
      ]
    );
    new import_obsidian7.Setting(parent).setName("\uCCAD\uD0B9 \uC804\uB7B5").setDesc(
      "Markdown \uAD6C\uC870 \uC778\uC2DD \uC804\uB7B5\uC744 \uD3EC\uD568\uD574 \uBCC0\uACBD \uC2DC \uC804\uCCB4 \uC778\uB371\uC2A4 \uC7AC\uAD6C\uCD95\uC774 \uD544\uC694\uD569\uB2C8\uB2E4."
    ).addDropdown(
      (dropdown) => dropdown.addOption("paragraph-v1", "\uBB38\uB2E8 \uAE30\uBC18 (\uAE30\uBCF8\uAC12)").addOption("markdown-v2", "Markdown \uAD6C\uC870 \uC778\uC2DD").setValue(draft.chunkingStrategy).onChange((value) => {
        draft.chunkingStrategy = value;
        this.display();
      })
    );
    this.numericFields(
      parent,
      "BM25 / \uBCA1\uD130 / \uCD5C\uC885 \uD6C4\uBCF4 / RRF k",
      "\uAC80\uC0C9\uC774 '\uD6C4\uBCF4\uB97C \uB113\uAC8C \uBAA8\uC544 \uC735\uD569\uD55C \uB4A4 \uCD5C\uC885 \uACB0\uACFC\uB9CC \uBC18\uD658'\uD558\uB294 \uB108\uBE44\uB97C \uC870\uC815\uD569\uB2C8\uB2E4. \uAE30\uBCF8\uAC12 80 / 80 / 40\uC740 K_Notes \uACE8\uB4DC\uC14B \uAE30\uC900 recall@40 0.856\uC73C\uB85C \uCE21\uC815\uD574 \uC815\uD55C \uAC12\uC785\uB2C8\uB2E4.",
      [
        {
          label: "BM25",
          value: draft.bm25TopK,
          set: (v) => {
            draft.bm25TopK = v;
          }
        },
        {
          label: "\uBCA1\uD130",
          value: draft.vectorTopK,
          set: (v) => {
            draft.vectorTopK = v;
          }
        },
        {
          label: "\uCD5C\uC885",
          value: draft.finalTopK,
          set: (v) => {
            draft.finalTopK = v;
          }
        },
        {
          label: "RRF k",
          value: draft.rrfK,
          set: (v) => {
            draft.rrfK = v;
          }
        }
      ]
    );
    parent.createEl("div", {
      cls: "vault-search-setting-hint",
      text: "\u2022 bm25TopK: \uD0A4\uC6CC\uB4DC(BM25)\uB85C \uBF51\uB294 \uD6C4\uBCF4 \uCCAD\uD06C \uC218. \uB113\uD788\uBA74 \uC815\uD655\uD55C \uB2E8\uC5B4\uAC00 \uD769\uC5B4\uC9C4 \uD30C\uC77C\uB3C4 \uB193\uCE58\uC9C0 \uC54A\uC9C0\uB9CC, \uC7A1\uC74C\uC774 \uB298 \uC218 \uC788\uC2B5\uB2C8\uB2E4.\n\u2022 vectorTopK: \uC758\uBBF8(\uC784\uBCA0\uB529) \uC720\uC0AC\uB3C4\uB85C \uBF51\uB294 \uD6C4\uBCF4 \uCCAD\uD06C \uC218. \uB113\uD788\uBA74 \uD45C\uD604\uC774 \uB2EC\uB77C\uB3C4 \uAD00\uB828\uB41C \uD30C\uC77C\uC774 \uD68C\uC218\uB429\uB2C8\uB2E4.\n\u2022 finalTopK: \uCD5C\uC885 \uBC18\uD658 \uACB0\uACFC \uC218. \uC5D0\uC774\uC804\uD2B8\uAC00 \uB113\uAC8C \uC870\uC0AC\uD560 \uB54C\uB294 40\uAC1C \uC815\uB3C4\uAC00 \uC801\uB2F9\uD569\uB2C8\uB2E4.\n\u2022 rrfK: \uC5EC\uB7EC \uCC44\uB110 \uACB0\uACFC\uB97C \uC735\uD569\uD560 \uB54C \uC21C\uC704 \uC810\uC218\uB97C \uD3C9\uD0C4\uD654\uD558\uB294 \uC0C1\uC218\uC785\uB2C8\uB2E4. \uACB0\uACFC\uAC00 \uD55C \uCC44\uB110\uC5D0 \uCE58\uC6B0\uCE58\uBA74 \uC774 \uAC12\uC744 \uC904\uC5EC \uBCF4\uC138\uC694.\n\uBC14\uAFB8\uBA74 \uC2E4\uD589 \uC911 \uC11C\uBE44\uC2A4\uC5D0 \uC989\uC2DC \uBC18\uC601\uB418\uBA70, \uACB0\uACFC\uAC00 \uC774\uC0C1\uD558\uBA74 \uAE30\uBCF8\uAC12\uC73C\uB85C \uB418\uB3CC\uB9AC\uBA74 \uB429\uB2C8\uB2E4."
    });
    this.numericFields(
      parent,
      "\uAC80\uC0C9 \uB2E4\uC591\uC131 / \uC81C\uBAA9 \uAC00\uC911\uCE58",
      "\uD30C\uC77C\uB2F9 \uCD5C\uB300 \uCCAD\uD06C \uC218\uC640 \uD30C\uC77C\uBA85\xB7\uACBD\uB85C\xB7\uD5E4\uB529 RRF \uAC00\uC911\uCE58\uC785\uB2C8\uB2E4. \uAE30\uBCF8\uAC12\uC740 1 / 1.0\uC785\uB2C8\uB2E4.",
      [
        {
          label: "\uD30C\uC77C\uB2F9 \uCCAD\uD06C",
          value: draft.maxChunksPerFile,
          set: (v) => {
            draft.maxChunksPerFile = v;
          }
        },
        {
          label: "\uC81C\uBAA9 \uAC00\uC911\uCE58",
          value: draft.titleRrfWeight,
          allowZero: true,
          set: (v) => {
            draft.titleRrfWeight = v;
          }
        }
      ]
    );
    parent.createEl("div", {
      cls: "vault-search-setting-hint",
      text: "\u2022 maxChunksPerFile: \uD55C \uD30C\uC77C\uC774 \uCD5C\uC885 \uACB0\uACFC\uC5D0\uC11C \uCC28\uC9C0\uD560 \uC218 \uC788\uB294 \uCCAD\uD06C \uC218. 1\uC774\uBA74 \uAC01 \uD30C\uC77C\uC740 \uACB0\uACFC 1\uAC1C\uB85C \uC81C\uD55C\uB418\uC5B4 \uB2E4\uB978 \uD30C\uC77C\uB3C4 \uBCFC \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uD55C \uD30C\uC77C\uC758 \uC5EC\uB7EC \uAD6C\uC808\uC744 \uBCF4\uB824\uBA74 \uB298\uB824 \uBCF4\uC138\uC694.\n\u2022 titleRrfWeight: \uD30C\uC77C\uBA85\xB7\uACBD\uB85C\xB7\uD5E4\uB529 \uB9E4\uCE58\uAC00 \uACB0\uACFC \uC21C\uC704\uC5D0 \uBBF8\uCE58\uB294 \uAC00\uC911\uCE58. \uD30C\uC77C \uC81C\uBAA9\uC744 \uC911\uC694\uD558\uAC8C \uC5EC\uAE30\uB824\uBA74 \uC62C\uB9AC\uC138\uC694."
    });
    new import_obsidian7.Setting(parent).setName("\uC811\uB450\uC0AC \uAC80\uC0C9 \uD3F4\uBC31").setDesc(
      "\uC815\uD655 BM25 \uACB0\uACFC\uAC00 \uC5C6\uC744 \uB54C \uD1A0\uD070 \uC811\uB450\uC0AC \uAC80\uC0C9\uC73C\uB85C \uD55C \uBC88 \uB354 \uCC3E\uC2B5\uB2C8\uB2E4."
    ).addToggle(
      (toggle) => toggle.setValue(draft.prefixFallback).onChange((value) => {
        draft.prefixFallback = value;
      })
    );
    new import_obsidian7.Setting(parent).setName("\uB3D9\uAE30\uD654 debounce (ms)").addText(
      (text) => text.setValue(String(draft.syncDebounceMs)).onChange((value) => {
        draft.syncDebounceMs = this.positiveNumber(value, draft.syncDebounceMs);
      })
    );
    new import_obsidian7.Setting(parent).setName("\uC790\uB3D9 \uC99D\uBD84 \uB3D9\uAE30\uD654").addToggle(
      (toggle) => toggle.setValue(draft.autoSync).onChange((value) => {
        draft.autoSync = value;
      })
    );
    new import_obsidian7.Setting(parent).setName("\uC2DC\uC791 \uC2DC \uC804\uCCB4 \uB300\uC870").addToggle(
      (toggle) => toggle.setValue(draft.startupReconcile).onChange((value) => {
        draft.startupReconcile = value;
      })
    );
  }
  renderStatusCard(parent, status) {
    const card = parent.createDiv({ cls: "vault-search-status-card" });
    const health = card.createDiv({ cls: "vault-search-status-health" });
    const dot = health.createEl("span", { cls: "vault-search-dot" });
    const label = health.createEl("span", { cls: "vault-search-status-label" });
    card.createDiv({ cls: "vault-search-status-sep" });
    const files = this.statusMetric(card, "\uD30C\uC77C");
    const chunks = this.statusMetric(card, "\uCCAD\uD06C");
    const extra = card.createDiv({
      cls: "vault-search-status-metric vault-search-status-last"
    });
    extra.createEl("div", {
      cls: "vault-search-status-mlabel",
      text: "\uB9C8\uC9C0\uB9C9 \uC5C5\uB370\uC774\uD2B8"
    });
    const extraValue = extra.createEl("div", {
      cls: "vault-search-status-value vault-search-status-stamp"
    });
    const warn = parent.createDiv({ cls: "vault-search-inline-warn" });
    this.statusEls = {
      root: card,
      dot,
      label,
      files,
      chunks,
      extra: extraValue,
      warn
    };
    this.paintStatus(status);
  }
  statusMetric(parent, caption) {
    const metric = parent.createDiv({ cls: "vault-search-status-metric" });
    const value = metric.createDiv({ cls: "vault-search-status-value" });
    metric.createDiv({ cls: "vault-search-status-mlabel", text: caption });
    return value;
  }
  paintStatus(status) {
    const els = this.statusEls;
    if (!els) return;
    const health = this.statusHealth(status);
    els.dot.className = `vault-search-dot vault-search-dot-${health.tone}`;
    els.label.setText(health.label);
    els.root.toggleClass("vault-search-error", Boolean(status.error));
    if (status.count_available === false) {
      els.files.setText("\u2014");
      els.chunks.setText("\u2014");
    } else {
      els.files.setText(
        status.files === void 0 ? "\u2026" : status.files.toLocaleString()
      );
      els.chunks.setText(
        status.chunks === void 0 ? "\u2026" : status.chunks.toLocaleString()
      );
    }
    els.extra.setText(
      status.progress || this.formatUpdatedAt(status.last_updated_at)
    );
    const warnings = [
      status.error ? `\uC624\uB958: ${status.error}` : "",
      status.pending_recovery_required ? `\uBCF5\uAD6C \uC7AC\uC2DC\uB3C4 \uD544\uC694: ${status.pending_recovery_warning || "pending path journal"}` : "",
      status.index_rebuild_required ? `\uC778\uB371\uC2A4 \uD638\uD658\uC131 \uBB38\uC81C: ${status.recommended_action === "rebuild_vectors" ? "\uBCA1\uD130 \uC7AC\uAD6C\uCD95 \uD544\uC694" : "\uC804\uCCB4 \uC7AC\uAD6C\uCD95 \uD544\uC694"}` : "",
      this.owner.runtimeWarning || ""
    ].filter(Boolean);
    els.warn.setText(warnings.join("\n"));
    els.warn.toggleClass("is-visible", warnings.length > 0);
  }
  statusHealth(status) {
    if (status.error || status.state === "error") {
      return { tone: "bad", label: "\uC624\uB958" };
    }
    switch (status.state) {
      case "ready":
      case "idle":
        if (status.files === 0) return { tone: "mid", label: "\uC778\uB371\uC2A4 \uC5C6\uC74C" };
        return { tone: "good", label: "\uCD5C\uC2E0" };
      case "ready_no_index":
        return { tone: "mid", label: "\uC778\uB371\uC2A4 \uC5C6\uC74C" };
      case "starting":
      case "loading_model":
        return { tone: "accent", label: "\uC2DC\uC791 \uC911\u2026" };
      case "syncing":
        return { tone: "accent", label: "\uB3D9\uAE30\uD654 \uC911\u2026" };
      case "reconciling":
        return { tone: "accent", label: "\uB300\uC870 \uC911\u2026" };
      case "rebuilding":
      case "rebuilding_vectors":
        return { tone: "accent", label: "\uC7AC\uAD6C\uCD95 \uC911\u2026" };
      case "stopped":
      default:
        return { tone: "mid", label: "\uC911\uC9C0\uB428" };
    }
  }
  heading(parent, name) {
    new import_obsidian7.Setting(parent).setName(name).setHeading();
  }
  addSegmented(setting, opts, selected, onPick) {
    const seg = setting.controlEl.createDiv({ cls: "vault-search-seg" });
    for (const option of opts) {
      const button = seg.createEl("button", {
        cls: "vault-search-seg-opt",
        text: option.label,
        attr: { type: "button" }
      });
      if (option.value === selected) button.addClass("is-active");
      button.addEventListener("click", () => onPick(option.value));
    }
  }
  /** Render a numeric row as labeled horizontal fields (label above each
   *  input) laid out BELOW the setting name/description across the full width,
   *  instead of squeezing several fields into the right control column (which
   *  runs out of space for 4+ fields). */
  numericFields(parent, name, desc, fields) {
    const setting = new import_obsidian7.Setting(parent).setName(name).setDesc(desc).setClass("vault-search-fields-below");
    const control = setting.controlEl;
    control.addClass("vault-search-num-fields");
    for (const field of fields) {
      const group = control.createDiv({ cls: "vault-search-num-field" });
      group.createEl("span", {
        text: field.label,
        cls: "vault-search-num-field-label"
      });
      const input = group.createEl("input", {
        type: "text",
        cls: "vault-search-num-field-input",
        value: String(field.value)
      });
      input.addEventListener("input", () => {
        const parsed = Number(input.value);
        const valid = Number.isFinite(parsed) && (field.allowZero ? parsed >= 0 : parsed > 0);
        if (valid) field.set(parsed);
      });
    }
  }
  lines(value) {
    return value.split(/\r?\n/).map((line) => line.trim().replace(/\\/g, "/")).filter(Boolean);
  }
  formatUpdatedAt(epoch) {
    if (epoch == null || !Number.isFinite(epoch) || epoch <= 0) return "\uC5C6\uC74C";
    const d = new Date(epoch * 1e3);
    if (Number.isNaN(d.getTime())) return "\uC5C6\uC74C";
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }
  agentStatusText(agent) {
    const agents = agent.agentsFile === "absent" ? "AGENTS.md: \uC5C6\uC74C" : agent.agentsFile === "managed" ? "AGENTS.md: \uAD00\uB9AC \uBE14\uB85D \uC788\uC74C" : agent.agentsFile === "conflict" ? "AGENTS.md: \uAE30\uC874 \uAC80\uC0C9 \uC9C0\uC2DC \uC788\uC74C (\uC790\uB3D9 \uD1B5\uD569 \uC548 \uD568)" : "AGENTS.md: \uAE30\uC874 \uD30C\uC77C \uC788\uC74C";
    const claude = agent.claudeFile === "absent" ? "CLAUDE.md: \uC5C6\uC74C" : agent.claudeFile === "managed" ? "CLAUDE.md: \uAD00\uB9AC \uBE14\uB85D \uC788\uC74C" : agent.claudeFile === "conflict" ? "CLAUDE.md: \uAE30\uC874 \uAC80\uC0C9 \uC9C0\uC2DC \uC788\uC74C (\uC790\uB3D9 \uD1B5\uD569 \uC548 \uD568)" : "CLAUDE.md: \uAE30\uC874 \uD30C\uC77C \uC788\uC74C";
    const wrapper = agent.wrapper ? "\uB798\uD37C: \uC124\uCE58\uB428" : "\uB798\uD37C: \uC5C6\uC74C";
    const skill = agent.skill === "absent" ? "\uC2A4\uD0AC(Claude): \uC5C6\uC74C" : agent.skill === "managed" ? "\uC2A4\uD0AC(Claude): \uAD00\uB9AC\uB428" : "\uC2A4\uD0AC(Claude): \uAE30\uC874 \uD30C\uC77C";
    const agentsSkill = agent.agentsSkill ? "\uC2A4\uD0AC(Codex/Antigravity/OpenCode): \uC124\uCE58\uB428" : "\uC2A4\uD0AC(Codex/Antigravity/OpenCode): \uC5C6\uC74C";
    return `\uD604\uC7AC \uC0C1\uD0DC \u2014 ${agents} / ${claude} / ${wrapper} / ${skill} / ${agentsSkill}`;
  }
  positiveNumber(value, fallback) {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
  }
  nonnegativeNumber(value, fallback) {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  }
  showError(error) {
    new import_obsidian7.Notice(
      `Vault Search \uC624\uB958: ${error instanceof Error ? error.message : String(error)}`,
      8e3
    );
    this.display();
  }
};

// src/vault-event-queue.ts
var VaultEventQueue = class {
  constructor(debounceMs, flushCallback, maxBatchSize = 200) {
    this.debounceMs = debounceMs;
    this.flushCallback = flushCallback;
    this.maxBatchSize = maxBatchSize;
  }
  changed = /* @__PURE__ */ new Set();
  deleted = /* @__PURE__ */ new Set();
  timer = null;
  flushing = false;
  disposed = false;
  consecutiveFailures = 0;
  markChanged(path5) {
    if (this.disposed || !path5.toLowerCase().endsWith(".md")) return;
    this.deleted.delete(path5);
    this.changed.add(path5);
    this.schedule();
  }
  markDeleted(path5) {
    if (this.disposed || !path5.toLowerCase().endsWith(".md")) return;
    this.changed.delete(path5);
    this.deleted.add(path5);
    this.schedule();
  }
  async flush() {
    if (this.disposed || this.flushing) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.changed.size === 0 && this.deleted.size === 0) return;
    this.flushing = true;
    const changed = [...this.changed].slice(0, this.maxBatchSize);
    const remaining = Math.max(0, this.maxBatchSize - changed.length);
    const deleted = [...this.deleted].slice(0, remaining);
    for (const path5 of changed) this.changed.delete(path5);
    for (const path5 of deleted) this.deleted.delete(path5);
    const requeue = () => {
      if (this.disposed) return;
      for (const path5 of changed) {
        if (!this.deleted.has(path5)) this.changed.add(path5);
      }
      for (const path5 of deleted) {
        if (!this.changed.has(path5)) this.deleted.add(path5);
      }
      this.consecutiveFailures += 1;
    };
    try {
      const accepted = await this.flushCallback(changed, deleted);
      if (!accepted) {
        requeue();
      } else {
        this.consecutiveFailures = 0;
      }
    } catch {
      requeue();
    } finally {
      this.flushing = false;
      if (!this.disposed && (this.changed.size || this.deleted.size)) {
        this.schedule();
      }
    }
  }
  clear() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.changed.clear();
    this.deleted.clear();
    this.consecutiveFailures = 0;
  }
  dispose() {
    this.disposed = true;
    this.clear();
  }
  schedule() {
    if (this.disposed) return;
    if (this.timer) clearTimeout(this.timer);
    const base = Math.max(100, this.debounceMs());
    const delay = this.consecutiveFailures > 1 ? Math.min(3e4, base * 2 ** Math.min(this.consecutiveFailures - 1, 5)) : base;
    this.timer = setTimeout(() => void this.flush(), delay);
  }
};

// src/search-modal.ts
var import_obsidian10 = require("obsidian");

// src/search-session.ts
function selectedTextQuery(editor) {
  return editor.getSelection();
}
var SearchSession = class {
  constructor(search, stateChanged, debounceMs = 250) {
    this.search = search;
    this.stateChanged = stateChanged;
    this.debounceMs = debounceMs;
  }
  timer = null;
  generation = 0;
  setQuery(value) {
    const query = value.trim();
    const generation = ++this.generation;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (query.length < 2) {
      this.stateChanged({ kind: "idle" });
      return;
    }
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.execute(query, generation);
    }, this.debounceMs);
  }
  dispose() {
    this.generation++;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
  async execute(query, generation) {
    this.stateChanged({ kind: "loading" });
    try {
      const results = await this.search(query);
      if (generation !== this.generation) return;
      this.stateChanged({ kind: "results", results });
    } catch (error) {
      if (generation !== this.generation) return;
      this.stateChanged({
        kind: "unavailable",
        message: error instanceof Error ? error.message : String(error)
      });
    }
  }
};

// src/search-result-view.ts
function resultLocation(result) {
  return { path: result.file_path, line: Math.max(1, result.start_line ?? 1) };
}
var SearchResultView = class {
  constructor(containerEl, openResult) {
    this.containerEl = containerEl;
    this.openResult = openResult;
  }
  render(results) {
    this.containerEl.empty();
    if (results.length === 0) {
      this.containerEl.createDiv({ cls: "vault-search-empty", text: "\uAC80\uC0C9 \uACB0\uACFC\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4." });
      return;
    }
    for (const result of results) {
      const location = resultLocation(result);
      const item = this.containerEl.createEl("button", { cls: "vault-search-result" });
      const header = item.createDiv({ cls: "vault-search-result-header" });
      header.createSpan({
        cls: "vault-search-result-file",
        text: result.file_path.split("/").pop()?.replace(/\.md$/i, "") || result.file_path
      });
      const badges = header.createSpan({ cls: "vault-search-result-badges" });
      for (const channel of result.channels ?? []) {
        badges.createSpan({ cls: "vault-search-channel", text: channel });
      }
      const heading = result.heading_path?.filter(Boolean).join(" \u203A ");
      if (heading) item.createDiv({ cls: "vault-search-result-heading", text: heading });
      item.createDiv({ cls: "vault-search-result-snippet", text: result.content.replace(/\s+/g, " ").trim() });
      item.addEventListener("click", () => void this.openResult(location));
    }
  }
};

// src/search-api.ts
var SearchApi = class {
  constructor(owner) {
    this.owner = owner;
  }
  async search(query) {
    await this.owner.ensureSearchStarted();
    try {
      return await this.runSearch(query);
    } catch (error) {
      if (error instanceof BackendCallError && error.code === "MODEL_LOADING") {
        await this.owner.ensureSearchStarted();
        return await this.runSearch(query);
      }
      throw error;
    }
  }
  async runSearch(query) {
    const response = await this.owner.backend.call(
      "search",
      { query, verbose: true },
      3e4
    );
    return response.results;
  }
};

// src/note-actions.ts
var import_obsidian9 = require("obsidian");

// src/history.ts
var import_obsidian8 = require("obsidian");

// src/answer-renderer.ts
var HEADING_TAGS = ["h3", "h4", "h5", "h6", "h6", "h6"];
var HEADING_RE = /^(#{1,6})(?!#)[ \t]*(.+)$/;
var BULLET_RE = /^\s*[-*]\s+(.+)$/;
var TASK_RE = /^\s*[-*]\s+\[([ xX])\]\s+(.+)$/;
var NUMBERED_RE = /^\s*(\d+)[.)]\s+(.+)$/;
var QUOTE_RE = /^\s*>\s?(.+)$/;
var HR_RE = /^\s*(?:---+|\*\*\*+)\s*$/;
var FENCE_RE = /^\s*```/;
function isBlockStart(line) {
  return FENCE_RE.test(line) || HEADING_RE.test(line) || BULLET_RE.test(line) || NUMBERED_RE.test(line) || QUOTE_RE.test(line) || HR_RE.test(line) || line.trim().startsWith("|");
}
var AnswerRenderer = class {
  constructor(containerEl, options) {
    this.containerEl = containerEl;
    this.options = options;
  }
  render(answer, citations, actions) {
    this.containerEl.empty();
    const byId = new Map(citations.map((citation) => [citation.id, citation]));
    const counts = this.fileCounts(citations);
    const toolbar = this.containerEl.createDiv({
      cls: "vault-answer-toolbar"
    });
    const toolbarActions = typeof actions === "function" ? { onCopy: actions } : actions || {};
    if (toolbarActions.onCopy) {
      const onCopy = toolbarActions.onCopy;
      const copy = toolbar.createEl("button", {
        text: "\uBCF5\uC0AC",
        cls: "vault-answer-btn vault-answer-copy",
        attr: { type: "button", "aria-label": "\uB2F5\uBCC0 \uC804\uCCB4 \uD14D\uC2A4\uD2B8 \uBCF5\uC0AC" }
      });
      copy.addEventListener("click", () => {
        void (async () => {
          try {
            const result = await onCopy(answer);
            if (result !== false) {
              copy.setText("\uBCF5\uC0AC\uB428 \u2713");
              globalThis.setTimeout(() => copy.setText("\uBCF5\uC0AC"), 1500);
            } else {
              copy.setText("\uBCF5\uC0AC");
            }
          } catch {
            copy.setText("\uBCF5\uC0AC");
          }
        })();
      });
    }
    if (toolbarActions.onCreateNote) {
      const onCreateNote = toolbarActions.onCreateNote;
      const newNote = toolbar.createEl("button", {
        text: "\uC0C8 \uB178\uD2B8",
        cls: "vault-answer-btn vault-answer-new-note",
        attr: { type: "button", "aria-label": "\uB2F5\uBCC0\uC744 \uC0C8 \uB9C8\uD06C\uB2E4\uC6B4 \uB178\uD2B8\uB85C \uC0DD\uC131" }
      });
      newNote.addEventListener("click", () => {
        void (async () => {
          try {
            const result = await onCreateNote(answer);
            if (result !== false) {
              newNote.setText("\uC0DD\uC131\uB428 \u2713");
              globalThis.setTimeout(() => newNote.setText("\uC0C8 \uB178\uD2B8"), 1500);
            } else {
              newNote.setText("\uC0C8 \uB178\uD2B8");
            }
          } catch {
            newNote.setText("\uC0C8 \uB178\uD2B8");
          }
        })();
      });
    }
    if (toolbarActions.onInsertToActive) {
      const onInsertToActive = toolbarActions.onInsertToActive;
      const insert = toolbar.createEl("button", {
        text: "\uD604\uC7AC \uB178\uD2B8\uC5D0 \uC0BD\uC785",
        cls: "vault-answer-btn vault-answer-insert",
        attr: {
          type: "button",
          "aria-label": "\uD604\uC7AC \uC5F4\uB824 \uC788\uB294 \uB178\uD2B8\uC5D0 \uB2F5\uBCC0 \uB0B4\uC6A9 \uCD94\uAC00"
        }
      });
      insert.addEventListener("click", () => {
        void (async () => {
          try {
            const result = await onInsertToActive(answer);
            if (result !== false) {
              insert.setText("\uC0BD\uC785\uB428 \u2713");
              globalThis.setTimeout(() => insert.setText("\uD604\uC7AC \uB178\uD2B8\uC5D0 \uC0BD\uC785"), 1500);
            } else {
              insert.setText("\uD604\uC7AC \uB178\uD2B8\uC5D0 \uC0BD\uC785");
            }
          } catch {
            insert.setText("\uD604\uC7AC \uB178\uD2B8\uC5D0 \uC0BD\uC785");
          }
        })();
      });
    }
    const body = this.containerEl.createDiv({ cls: "vault-answer-body" });
    this.renderBlocks(body, answer, byId, counts);
  }
  renderBlocks(container, answer, byId, counts) {
    const lines = answer.split(/\r?\n/);
    let index = 0;
    while (index < lines.length) {
      const line = lines[index].trimEnd();
      if (!line.trim()) {
        index++;
        continue;
      }
      if (FENCE_RE.test(line)) {
        const codeLines = [];
        index++;
        while (index < lines.length && !FENCE_RE.test(lines[index])) {
          codeLines.push(lines[index]);
          index++;
        }
        if (index < lines.length && FENCE_RE.test(lines[index])) {
          index++;
        }
        const pre = container.createEl("pre", { cls: "vault-answer-code" });
        pre.createEl("code", { text: codeLines.join("\n") });
        continue;
      }
      const heading = HEADING_RE.exec(line);
      if (heading) {
        const level = heading[1].length;
        const tag = HEADING_TAGS[level - 1] ?? "h6";
        const element = container.createEl(tag, {
          cls: "vault-answer-heading"
        });
        this.renderInline(element, heading[2].trim(), byId, counts);
        index++;
        continue;
      }
      const bullet = BULLET_RE.exec(line);
      const numbered = NUMBERED_RE.exec(line);
      if (bullet || numbered) {
        index = this.renderList(container, lines, index, byId, counts);
        continue;
      }
      const quote = QUOTE_RE.exec(line);
      if (quote) {
        const block = container.createEl("blockquote", {
          cls: "vault-answer-quote"
        });
        this.renderInline(block, quote[1], byId, counts);
        index++;
        continue;
      }
      if (HR_RE.test(line)) {
        container.createEl("hr", { cls: "vault-answer-rule" });
        index++;
        continue;
      }
      if (line.trim().startsWith("|")) {
        index = this.renderTable(container, lines, index, byId, counts);
        continue;
      }
      const paragraph = container.createDiv({ cls: "vault-answer-paragraph" });
      let advanced = false;
      while (index < lines.length && lines[index].trim()) {
        if (advanced && isBlockStart(lines[index])) break;
        if (paragraph.children.length > 0) paragraph.createEl("br");
        this.renderInline(paragraph, lines[index].trim(), byId, counts);
        index++;
        advanced = true;
      }
    }
  }
  /** Leading whitespace width for list nesting: tabs count as 2 spaces so a
   *  tabbed level and a 2-space level compare equal. */
  listIndent(line) {
    let width = 0;
    for (const char of line) {
      if (char === " ") width += 1;
      else if (char === "	") width += 2;
      else break;
    }
    return width;
  }
  /** Render a (possibly nested, mixed) list block. Consecutive ordered items
   *  at the same nesting level share ONE <ol>, so the browser numbers them
   *  1, 2, 3… continuously instead of restarting at 1 per item; deeper
   *  indents nest inside the parent item, matching how the markdown renders
   *  in an Obsidian note. Blank lines between items keep the list going (a
   *  markdown list only ends at a real non-list line): splitting there would
   *  create one <ol> per item and every item would renumber from 1. Task
   *  items (- [ ] / - [x]) render as read-only checkboxes. */
  renderList(container, lines, index, byId, counts) {
    const stack = [];
    while (index < lines.length) {
      const raw = lines[index];
      if (!raw.trim()) {
        let next = index;
        while (next < lines.length && !lines[next].trim()) next++;
        const nextLine = next < lines.length ? lines[next].trim() : "";
        if (!BULLET_RE.test(nextLine) && !NUMBERED_RE.test(nextLine)) break;
        index = next;
        continue;
      }
      const trimmed = raw.trim();
      const bullet = BULLET_RE.exec(trimmed);
      const numbered = NUMBERED_RE.exec(trimmed);
      if (!bullet && !numbered) break;
      const ordered = Boolean(numbered);
      const task = ordered ? null : TASK_RE.exec(trimmed);
      const content = ordered ? numbered[2] : task ? task[2] : bullet[1];
      const indent = this.listIndent(raw);
      while (stack.length > 0 && indent < stack[stack.length - 1].indent) {
        stack.pop();
      }
      if (stack.length > 0 && indent === stack[stack.length - 1].indent && stack[stack.length - 1].ordered !== ordered) {
        stack.pop();
      }
      if (stack.length > 0 && indent === stack[stack.length - 1].indent) {
        const frame = stack[stack.length - 1];
        frame.lastItem = this.createListItem(
          frame.el,
          task,
          content,
          byId,
          counts
        );
      } else {
        const parent = stack.length > 0 ? stack[stack.length - 1].lastItem : container;
        const el = parent.createEl(ordered ? "ol" : "ul", {
          cls: "vault-answer-list"
        });
        const item = this.createListItem(el, task, content, byId, counts);
        stack.push({ el, indent, ordered, lastItem: item });
      }
      index++;
    }
    return index;
  }
  /** Create one list item. Task items (- [ ] / - [x]) render a read-only
   *  checkbox input before the text, so the literal "[ ]" marker never
   *  shows and the item looks like a real Obsidian task list. */
  createListItem(list, task, content, byId, counts) {
    const item = list.createEl("li", { cls: "vault-answer-list-item" });
    if (task) {
      item.createEl("input", {
        cls: "vault-answer-task-checkbox",
        attr: {
          type: "checkbox",
          disabled: "disabled",
          ...task[1].toLowerCase() === "x" ? { checked: "checked" } : {}
        }
      });
    }
    this.renderInline(item, content, byId, counts);
    return item;
  }
  renderTable(container, lines, index, byId, counts) {
    const rows = [];
    while (index < lines.length && lines[index].trim().startsWith("|")) {
      const parts = lines[index].trim().split("|");
      let start = 0;
      let end = parts.length;
      if (parts.length > 1 && parts[0].trim() === "") start = 1;
      if (parts.length > 1 && parts.at(-1)?.trim() === "") end -= 1;
      rows.push(parts.slice(start, end).map((cell) => cell.trim()));
      index++;
    }
    const isSeparator = (cells) => cells.length > 0 && cells.every((cell) => /^:?-{2,}:?$/.test(cell));
    const header = rows.length >= 2 && isSeparator(rows[1]) ? rows[0] : null;
    const body = header ? rows.slice(2) : rows;
    const table = container.createEl("table", { cls: "vault-answer-table" });
    if (header) {
      const thead = table.createEl("thead");
      const row = thead.createEl("tr");
      for (const cell of header) {
        const th = row.createEl("th");
        this.renderInline(th, cell, byId, counts);
      }
    }
    const tbody = table.createEl("tbody");
    for (const cells of body) {
      const row = tbody.createEl("tr");
      for (const cell of cells) {
        const td = row.createEl("td");
        this.renderInline(td, cell, byId, counts);
      }
    }
    return index;
  }
  renderInline(parent, text, byId, counts) {
    const tokenPattern = /(\*\*[^*]+\*\*|`[^`]+`|\[S\d+\])/g;
    let cursor = 0;
    for (const match of text.matchAll(tokenPattern)) {
      const index = match.index ?? 0;
      if (index > cursor)
        parent.createSpan({ text: text.slice(cursor, index) });
      const token = match[0];
      if (token.startsWith("**")) {
        const inner = token.slice(2, -2);
        if (/`[^`]+`|\[S\d+\]/.test(inner)) {
          const strong = parent.createEl("strong");
          this.renderInline(strong, inner, byId, counts);
        } else {
          parent.createEl("strong", { text: inner });
        }
      } else if (token.startsWith("`")) {
        parent.createEl("code", { text: token.slice(1, -1) });
      } else {
        const id = token.slice(1, -1);
        const citation = byId.get(id);
        if (citation) {
          parent.createEl("button", {
            cls: "vault-answer-citation",
            text: this.citationLabel(citation, counts),
            attr: {
              type: "button",
              "aria-label": `${citation.file_path}:${citation.start_line}`
            }
          }).addEventListener(
            "click",
            () => void this.options.openCitation({
              path: citation.file_path,
              line: Math.max(1, citation.start_line)
            })
          );
        } else {
          parent.createSpan({ text: token });
        }
      }
      cursor = index + token.length;
    }
    if (cursor < text.length) parent.createSpan({ text: text.slice(cursor) });
  }
  citationLabel(citation, counts) {
    const name = citation.heading_path.length > 0 ? citation.heading_path[0] : this.fileStem(citation.file_path);
    const count = counts.get(citation.file_path) ?? 1;
    return count > 1 ? `${name} +${count}` : name;
  }
  fileStem(filePath) {
    const base = filePath.split("/").pop() ?? filePath;
    return base.replace(/\.md$/i, "");
  }
  fileCounts(citations) {
    const counts = /* @__PURE__ */ new Map();
    for (const citation of citations) {
      counts.set(citation.file_path, (counts.get(citation.file_path) ?? 0) + 1);
    }
    return counts;
  }
};
var CIRCLED_NUMBERS = [
  "\u2460",
  "\u2461",
  "\u2462",
  "\u2463",
  "\u2464",
  "\u2465",
  "\u2466",
  "\u2467",
  "\u2468",
  "\u2469",
  "\u246A",
  "\u246B",
  "\u246C",
  "\u246D",
  "\u246E",
  "\u246F",
  "\u2470",
  "\u2471",
  "\u2472",
  "\u2473"
];
var PROTECTED_SPAN_RE = /(```[\s\S]*?```|`[^`\n]+`|\[\[[^\]]+\]\]|\[(?:[^[\]]|\[[^\]]*\])*\]\([^)]+\))/g;
function escapeWikilinkPath(path5) {
  return path5.replace(/%/g, "%25").replace(/#/g, "%23").replace(/\[/g, "%5B").replace(/\]/g, "%5D").replace(/\|/g, "%7C").replace(/\^/g, "%5E");
}
function toNoteMarkdown(answer, citations) {
  const byId = new Map(citations.map((citation) => [citation.id, citation]));
  const fileToNumber = /* @__PURE__ */ new Map();
  const files = [];
  const numberFor = (citation) => {
    let number = fileToNumber.get(citation.file_path);
    if (number === void 0) {
      number = files.length + 1;
      fileToNumber.set(citation.file_path, number);
      files.push(citation.file_path);
    }
    return number;
  };
  const marker = (number) => CIRCLED_NUMBERS[number - 1] ?? String(number);
  const rewriteMarkers = (segment) => segment.replace(/\[S(\d+)\]/g, (match, id) => {
    const citation = byId.get(`S${id}`);
    if (!citation) return match;
    const number = numberFor(citation);
    const path5 = escapeWikilinkPath(citation.file_path.replace(/\.md$/i, ""));
    return `[[${path5}|${marker(number)}]]`;
  });
  const inline = answer.split(PROTECTED_SPAN_RE).map(
    (segment, segmentIndex) => segmentIndex % 2 === 1 ? segment : rewriteMarkers(segment)
  ).join("");
  if (files.length === 0) return inline;
  const list = files.map(
    (file, index) => `- ${marker(index + 1)} [[${escapeWikilinkPath(file.replace(/\.md$/i, ""))}]]`
  );
  return `${inline}

## \uADFC\uAC70
${list.join("\n")}`;
}

// src/history.ts
var DEFAULT_HISTORY_FOLDER = "AI Vault Search/history";
var HISTORY_SCHEMA = 1;
var WINDOWS_RESERVED_NAME_RE = /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i;
function historyTitle(query) {
  const words = query.trim().split(/\s+/).filter(Boolean);
  const first = words[0] ?? "\uB300\uD654";
  const rest = words.slice(1, 10).join(" ");
  const raw = rest ? `${first} ${rest}` : first;
  const safe = raw.replace(/[\x00-\x1f\x7f\\/:*?"<>|#^[\]]/g, " ").replace(/\s+/g, " ").trim();
  const clipped = (safe || "\uB300\uD654").slice(0, 60).replace(/[ .]+$/g, "");
  const name = clipped || "\uB300\uD654";
  return WINDOWS_RESERVED_NAME_RE.test(name) ? name.replace(/^([^.]+)/, "$1_") : name;
}
function normalizeHistoryFolder(folder) {
  const trimmed = (folder || DEFAULT_HISTORY_FOLDER).trim();
  const cleaned = trimmed.replace(/^[/\\]+|[/\\]+$/g, "").replace(/\\/g, "/");
  if (cleaned === "" || cleaned === "." || cleaned.split("/").includes("..")) {
    return DEFAULT_HISTORY_FOLDER;
  }
  return (0, import_obsidian8.normalizePath)(cleaned || DEFAULT_HISTORY_FOLDER);
}
function historyFileName(query, created) {
  const date = new Date(created);
  const pad = (n) => String(n).padStart(2, "0");
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}_${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(
    date.getSeconds()
  )}-${String(date.getMilliseconds()).padStart(3, "0")}`;
  return `${historyTitle(query)}@${stamp}.md`;
}
function yamlQuote(value) {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}
function yamlBlock(value) {
  const lines = value.split("\n");
  return `|-
${lines.map((line) => line ? `      ${line}` : "      ").join("\n")}`;
}
function unquote(value) {
  const trimmed = value.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
  return trimmed;
}
function buildHistoryNote(session) {
  const messages = session.messages.map(
    (message) => `  - role: ${message.role}
    content: ${yamlBlock(message.content)}`
  ).join("\n");
  const citations = session.citations.map(
    (citation) => [
      `  - id: ${citation.id}`,
      `    file: ${yamlQuote(citation.file_path)}`,
      `    line: ${citation.start_line}`,
      `    headings: ${yamlQuote(JSON.stringify(citation.heading_path))}`,
      `    rank: ${citation.rank}`,
      `    score: ${citation.score}`
    ].join("\n")
  ).join("\n");
  const toolLines = (session.toolActivity || []).map((entry) => {
    const parts = [
      `  - tool: ${yamlQuote(entry.toolName)}`,
      `    status: ${entry.status}`
    ];
    if (entry.serverName)
      parts.push(`    server: ${yamlQuote(entry.serverName)}`);
    if (typeof entry.durationMs === "number")
      parts.push(`    duration_ms: ${entry.durationMs}`);
    if (entry.truncated) parts.push(`    truncated: true`);
    return parts.join("\n");
  }).join("\n");
  const frontmatter = [
    "---",
    `ai_vault_search_history: ${HISTORY_SCHEMA}`,
    `title: ${yamlQuote(session.title)}`,
    `provider: ${yamlQuote(session.provider)}`,
    `model: ${yamlQuote(session.model)}`,
    `effort: ${yamlQuote(session.reasoningEffort)}`,
    `created: ${yamlQuote(session.created)}`,
    ...session.groundingKind ? [`grounding_kind: ${session.groundingKind}`] : [],
    "messages:",
    messages,
    "citations:",
    citations,
    ...toolLines ? ["tool_activity:", toolLines] : [],
    "---",
    ""
  ].join("\n");
  const body = session.messages.map(
    (message) => message.role === "user" ? `## Q
${message.content}` : `## A
${toNoteMarkdown(message.content, session.citations)}`
  ).join("\n\n");
  return `${frontmatter}
${body}
`;
}
function parseHistoryNote(text) {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(normalized);
  if (!match) return null;
  if (!/^ai_vault_search_history:\s*1\s*$/m.test(match[1])) return null;
  const session = {
    title: "",
    created: "",
    provider: "",
    model: "",
    reasoningEffort: "",
    messages: [],
    citations: []
  };
  let message = null;
  let citation = null;
  let toolEntry = null;
  let block = null;
  let blockTarget = null;
  const fmLines = match[1].split("\n");
  for (let i = 0; i < fmLines.length; i++) {
    const line = fmLines[i];
    if (block) {
      if (/^ {6}/.test(line)) {
        block.push(line.slice(6));
        continue;
      }
      if (line === "") {
        let next = i + 1;
        while (next < fmLines.length && fmLines[next] === "") next++;
        if (next < fmLines.length && /^ {6}/.test(fmLines[next])) {
          block.push("");
          continue;
        }
      }
      blockTarget.content = block.join("\n");
      block = null;
      blockTarget = null;
    }
    if (line === "messages:" || line === "citations:") {
      message = null;
      citation = null;
      continue;
    }
    if (line === "tool_activity:") {
      citation = null;
      toolEntry = null;
      continue;
    }
    const messageStart = /^ {2}- role: (user|assistant)$/.exec(line);
    if (messageStart) {
      const next = {
        role: messageStart[1] === "user" ? "user" : "assistant",
        content: ""
      };
      message = next;
      session.messages.push(next);
      continue;
    }
    const contentStart = /^ {4}content: (.*)$/.exec(line);
    if (contentStart && message) {
      const value = contentStart[1];
      if (value === "|-" || value === "|") {
        block = [];
        blockTarget = message;
      } else {
        message.content = value;
      }
      continue;
    }
    const citationStart = /^ {2}- id: (.+)$/.exec(line);
    if (citationStart) {
      citation = { id: citationStart[1] };
      session.citations.push(citation);
      continue;
    }
    const toolStart = /^ {2}- tool: (.*)$/.exec(line);
    if (toolStart) {
      toolEntry = { toolName: unquote(toolStart[1]) };
      session.toolActivity = session.toolActivity || [];
      session.toolActivity.push(toolEntry);
      continue;
    }
    if (toolEntry) {
      const field = /^ {4}(status|server|duration_ms|truncated): (.*)$/.exec(
        line
      );
      if (field) {
        const key = field[1];
        const raw = field[2].trim();
        if (key === "status")
          toolEntry.status = raw;
        else if (key === "server") toolEntry.serverName = unquote(raw);
        else if (key === "duration_ms")
          toolEntry.durationMs = Number(raw);
        else if (key === "truncated") toolEntry.truncated = raw === "true";
      }
      continue;
    }
    if (citation) {
      const field = /^ {4}(file|line|headings|rank|score): (.*)$/.exec(line);
      if (field) {
        const key = field[1];
        const raw = field[2];
        if (key === "file") citation.file_path = unquote(raw);
        else if (key === "line") citation.start_line = Number(raw);
        else if (key === "rank") citation.rank = Number(raw);
        else if (key === "score") citation.score = Number(raw);
        else if (key === "headings") {
          try {
            citation.heading_path = JSON.parse(unquote(raw));
          } catch {
            citation.heading_path = [];
          }
        }
      }
      continue;
    }
    const top = /^([a-zA-Z_]+): (.*)$/.exec(line);
    if (top) {
      const key = top[1];
      const raw = top[2];
      if (key === "title") session.title = unquote(raw);
      else if (key === "provider") session.provider = unquote(raw);
      else if (key === "model") session.model = unquote(raw);
      else if (key === "effort") session.reasoningEffort = unquote(raw);
      else if (key === "created") session.created = unquote(raw);
      else if (key === "grounding_kind")
        session.groundingKind = unquote(raw);
    }
  }
  if (block && blockTarget) {
    blockTarget.content = block.join("\n");
  }
  if (!session.title) session.title = "\uB300\uD654";
  return session;
}
async function listHistory(vault, folder) {
  const dir = normalizeHistoryFolder(folder);
  let children;
  try {
    const entry = vault.getAbstractFileByPath(dir);
    if (!entry || !Array.isArray(entry.children)) return [];
    children = entry.children;
  } catch {
    return [];
  }
  const metas = [];
  for (const child of children) {
    if (child.extension !== "md") continue;
    try {
      const file = vault.getFileByPath(child.path);
      if (!file) continue;
      const session = parseHistoryNote(await vault.read(file));
      if (!session) continue;
      metas.push({
        file: child.path,
        title: session.title,
        created: session.created,
        provider: session.provider,
        model: session.model,
        reasoningEffort: session.reasoningEffort,
        messageCount: session.messages.length
      });
    } catch {
    }
  }
  metas.sort((a, b) => b.created.localeCompare(a.created));
  return metas;
}
async function saveHistory(vault, folder, session, maxEntries = 0) {
  const dir = normalizeHistoryFolder(folder);
  const filePath = (0, import_obsidian8.normalizePath)(
    `${dir}/${historyFileName(session.title, session.created)}`
  );
  const content = buildHistoryNote(session);
  const entry = vault.getAbstractFileByPath(dir);
  if (!entry || !Array.isArray(entry.children)) {
    await vault.createFolder(dir);
  }
  const existing = vault.getFileByPath(filePath);
  if (existing) {
    await vault.process(existing, () => content);
  } else {
    await vault.create(filePath, content);
  }
  await pruneHistory(vault, folder, maxEntries);
  return filePath;
}
async function loadHistory(vault, filePath) {
  const file = vault.getFileByPath(filePath);
  if (!file) return null;
  try {
    return parseHistoryNote(await vault.read(file));
  } catch {
    return null;
  }
}
async function deleteHistory(vault, filePath) {
  const file = vault.getFileByPath(filePath);
  if (file) await vault.trash(file, false);
}
async function pruneHistory(vault, folder, maxEntries) {
  if (!maxEntries || maxEntries < 1) return;
  const metas = await listHistory(vault, folder);
  if (metas.length <= maxEntries) return;
  for (const stale of metas.slice(maxEntries)) {
    await deleteHistory(vault, stale.file);
  }
}

// src/note-actions.ts
function sanitizeNoteTitle(title) {
  const trimmed = title.trim();
  if (!trimmed) return "\uAC80\uC0C9 \uACB0\uACFC";
  const cleaned = historyTitle(trimmed);
  return cleaned || "\uAC80\uC0C9 \uACB0\uACFC";
}
function formatSearchResultsMarkdown(query, results) {
  const lines = [];
  const now = /* @__PURE__ */ new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const timeStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
    now.getDate()
  )} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  lines.push(`## \u{1F50D} \uBCFC\uD2B8 \uAC80\uC0C9: ${query}`);
  lines.push(`> \uAC80\uC0C9 \uC2DC\uAC01: ${timeStr} \xB7 \uCD1D ${results.length}\uAC1C \uACB0\uACFC`);
  lines.push("");
  if (results.length === 0) {
    lines.push("\uAC80\uC0C9 \uACB0\uACFC\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.");
    return lines.join("\n");
  }
  for (const result of results) {
    const fileStem = result.file_path.split("/").pop()?.replace(/\.md$/i, "") || result.file_path;
    const cleanPath = result.file_path.replace(/\.md$/i, "");
    const headings = result.heading_path?.filter(Boolean) ?? [];
    const headingSuffix = headings.length > 0 ? `#${headings.join("#")}` : "";
    const displayTitle = headings.length > 0 ? `${fileStem} \u203A ${headings.join(" \u203A ")}` : fileStem;
    lines.push(`- [[${cleanPath}${headingSuffix}|${displayTitle}]]`);
    if (result.content) {
      const snippet = result.content.replace(/\s+/g, " ").trim();
      lines.push(`  > ${snippet}`);
    }
  }
  return lines.join("\n");
}
function extractCleanNoteTitleAndBody(fallbackTitle, content) {
  const lines = content.split(/\r?\n/);
  let title = "";
  let headingIndex = -1;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const match = /^#\s+(.+)$/.exec(line);
    if (match && match[1].trim()) {
      title = sanitizeNoteTitle(match[1].trim());
      headingIndex = i;
      break;
    }
    break;
  }
  if (headingIndex >= 0 && title) {
    let nextIndex = headingIndex + 1;
    while (nextIndex < lines.length && !lines[nextIndex].trim()) {
      nextIndex++;
    }
    const remainingLines = lines.slice(nextIndex);
    return { title, body: remainingLines.join("\n").trimStart() };
  }
  return {
    title: sanitizeNoteTitle(fallbackTitle),
    body: content
  };
}
function ensureNoteFrontmatter(content) {
  const trimmed = content.trim();
  if (trimmed.startsWith("---")) {
    return content;
  }
  const now = /* @__PURE__ */ new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const createdStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
    now.getDate()
  )} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const frontmatter = [
    "---",
    `created: "${createdStr}"`,
    "---",
    ""
  ].join("\n");
  return `${frontmatter}
${content}`;
}
function getUniqueFilePath(app, folderPath, baseTitle) {
  const cleanFolder = folderPath.trim().replace(/^[/\\]+|[/\\]+$/g, "");
  let fileName = `${baseTitle}.md`;
  let fullPath = (0, import_obsidian9.normalizePath)(
    cleanFolder ? `${cleanFolder}/${fileName}` : fileName
  );
  let counter = 1;
  while (app.vault.getAbstractFileByPath(fullPath) && counter <= 1e3) {
    fileName = `${baseTitle} ${counter}.md`;
    fullPath = (0, import_obsidian9.normalizePath)(
      cleanFolder ? `${cleanFolder}/${fileName}` : fileName
    );
    counter++;
  }
  return fullPath;
}
function resolveTargetFolder(app, explicitFolder) {
  if (explicitFolder && explicitFolder.trim()) {
    return explicitFolder.trim().replace(/^[/\\]+|[/\\]+$/g, "");
  }
  try {
    const activeFile = app.workspace?.getActiveFile?.();
    const parent = app.fileManager?.getNewFileParent?.(activeFile?.path || "");
    if (parent && parent.path && parent.path !== "/" && parent.path !== ".") {
      return (0, import_obsidian9.normalizePath)(parent.path);
    }
  } catch {
  }
  return "";
}
async function createNoteFromMarkdown(app, options) {
  const { title, content, folder, openInNewTab = true } = options;
  const { title: cleanTitle, body: cleanBody } = extractCleanNoteTitleAndBody(
    title,
    content
  );
  const contentWithFrontmatter = ensureNoteFrontmatter(cleanBody);
  const cleanFolder = resolveTargetFolder(app, folder);
  try {
    if (cleanFolder) {
      const folderEntry = app.vault.getAbstractFileByPath(cleanFolder);
      if (!folderEntry) {
        await app.vault.createFolder(cleanFolder);
      }
    }
    const fullPath = getUniqueFilePath(app, cleanFolder, cleanTitle);
    const file = await app.vault.create(fullPath, contentWithFrontmatter);
    new import_obsidian9.Notice(`\uC0C8 \uB178\uD2B8\uB97C \uC0DD\uC131\uD588\uC2B5\uB2C8\uB2E4: ${file.basename}`);
    if (openInNewTab) {
      const leaf = app.workspace.getLeaf("tab");
      await leaf.openFile(file, { active: true });
    }
    return file;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    new import_obsidian9.Notice(`\uC0C8 \uB178\uD2B8 \uC0DD\uC131 \uC2E4\uD328: ${msg}`, 8e3);
    return null;
  }
}
function insertMarkdownToActiveNote(app, content) {
  const activeView = app.workspace.getActiveViewOfType(import_obsidian9.MarkdownView);
  if (!activeView || !activeView.editor) {
    new import_obsidian9.Notice("\uD604\uC7AC \uC5F4\uB824 \uC788\uB294 \uB9C8\uD06C\uB2E4\uC6B4 \uB178\uD2B8\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.");
    return false;
  }
  const editor = activeView.editor;
  const docLength = editor.getValue().length;
  if (docLength === 0) {
    editor.setValue(content);
  } else {
    const pos = editor.somethingSelected() ? editor.getCursor?.("to") ?? editor.getCursor?.() ?? { line: 0, ch: 0 } : editor.getCursor?.() ?? { line: 0, ch: 0 };
    const lineText = editor.getLine(pos.line) ?? "";
    if (lineText.trim().length > 0) {
      editor.replaceRange(`

${content}
`, pos);
    } else {
      editor.replaceRange(`${content}
`, pos);
    }
  }
  new import_obsidian9.Notice("\uD604\uC7AC \uB178\uD2B8\uC5D0 \uB0B4\uC6A9\uC744 \uCD94\uAC00\uD588\uC2B5\uB2C8\uB2E4.");
  return true;
}
async function copyMarkdownToClipboard(text, onNotify) {
  const notify = onNotify ?? ((ok) => new import_obsidian9.Notice(ok ? "\uBCF5\uC0AC\uD588\uC2B5\uB2C8\uB2E4." : "\uBCF5\uC0AC\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4."));
  const hasNavigator = typeof navigator !== "undefined" && Boolean(navigator.clipboard);
  const isSecure = typeof window === "undefined" || window.isSecureContext;
  if (hasNavigator && isSecure) {
    try {
      await navigator.clipboard.writeText(text);
      notify(true);
      return true;
    } catch {
      return fallbackCopyText(text, notify);
    }
  } else {
    return fallbackCopyText(text, notify);
  }
}
function fallbackCopyText(text, notify) {
  if (typeof document === "undefined" || !document.createElement) {
    notify(false);
    return false;
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.append(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  area.remove();
  notify(ok);
  return ok;
}

// src/search-modal.ts
var VaultSearchModal = class extends import_obsidian10.Modal {
  constructor(owner, initialQuery = "") {
    super(owner.app);
    this.owner = owner;
    this.initialQuery = initialQuery;
  }
  inputEl;
  statusEl;
  actionsBarEl;
  resultsEl;
  resultView;
  session;
  searchApi;
  onOpen() {
    this.modalEl.addClass("vault-search-modal");
    this.contentEl.empty();
    this.contentEl.createEl("h2", { text: "Vault Search" });
    this.inputEl = this.contentEl.createEl("input", {
      cls: "vault-search-input",
      attr: { type: "search", placeholder: "\uBCFC\uD2B8 \uAC80\uC0C9", "aria-label": "Vault Search query" }
    });
    this.statusEl = this.contentEl.createDiv({ cls: "vault-search-modal-status" });
    this.actionsBarEl = this.contentEl.createDiv({ cls: "vault-search-modal-actions" });
    this.resultsEl = this.contentEl.createDiv({ cls: "vault-search-results" });
    this.resultView = new SearchResultView(
      this.resultsEl,
      (location) => this.owner.openSearchResult(location)
    );
    this.searchApi = new SearchApi(this.owner);
    this.session = new SearchSession((query) => this.searchApi.search(query), (state) => this.renderState(state));
    this.inputEl.addEventListener("input", () => this.session.setQuery(this.inputEl.value));
    this.inputEl.value = this.initialQuery;
    this.renderBackendStatus(this.owner.backend.status);
    this.session.setQuery(this.initialQuery);
    this.inputEl.focus();
    this.inputEl.setSelectionRange(this.inputEl.value.length, this.inputEl.value.length);
  }
  onClose() {
    this.session?.dispose();
    this.contentEl.empty();
    this.owner.searchModalClosed(this);
  }
  updateBackendStatus(status) {
    if (this.statusEl) this.renderBackendStatus(status);
  }
  renderState(state) {
    if (state.kind === "idle") {
      this.actionsBarEl.empty();
      this.resultsEl.empty();
      return;
    }
    if (state.kind === "loading") {
      this.actionsBarEl.empty();
      this.resultsEl.empty();
      this.resultsEl.createDiv({ cls: "vault-search-empty", text: "\uAC80\uC0C9 \uC911\u2026" });
      return;
    }
    if (state.kind === "results") {
      this.renderActionsBar(state.results);
      this.resultView.render(state.results);
      return;
    }
    this.actionsBarEl.empty();
    this.resultsEl.empty();
    const unavailable = this.resultsEl.createDiv({ cls: "vault-search-unavailable" });
    unavailable.createDiv({ text: `\uAC80\uC0C9 \uC11C\uBE44\uC2A4\uB97C \uC0AC\uC6A9\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4: ${state.message}` });
    const button = unavailable.createEl("button", { text: "\uC124\uC815 \uC5F4\uAE30" });
    button.addEventListener("click", () => this.owner.openSearchSettings());
  }
  renderActionsBar(results) {
    this.actionsBarEl.empty();
    if (results.length === 0) return;
    const countSpan = this.actionsBarEl.createSpan({
      cls: "vault-search-modal-count",
      text: `${results.length}\uAC1C \uACB0\uACFC`
    });
    void countSpan;
    const buttons = this.actionsBarEl.createDiv({
      cls: "vault-search-modal-action-buttons"
    });
    const copyBtn = buttons.createEl("button", {
      text: "\uBCF5\uC0AC",
      cls: "vault-search-action-btn vault-search-action-copy",
      attr: { type: "button", "aria-label": "\uAC80\uC0C9 \uACB0\uACFC \uB9C8\uD06C\uB2E4\uC6B4 \uBCF5\uC0AC" }
    });
    copyBtn.addEventListener("click", () => {
      const query = this.inputEl.value.trim() || "\uAC80\uC0C9 \uACB0\uACFC";
      const md = formatSearchResultsMarkdown(query, results);
      void copyMarkdownToClipboard(md, (ok) => {
        copyBtn.setText(ok ? "\uBCF5\uC0AC\uB428 \u2713" : "\uBCF5\uC0AC \uC2E4\uD328");
        globalThis.setTimeout(() => copyBtn.setText("\uBCF5\uC0AC"), 1500);
      });
    });
    const newNoteBtn = buttons.createEl("button", {
      text: "\uC0C8 \uB178\uD2B8",
      cls: "vault-search-action-btn vault-search-action-new-note",
      attr: { type: "button", "aria-label": "\uAC80\uC0C9 \uACB0\uACFC\uB97C \uC0C8 \uB178\uD2B8\uB85C \uC0DD\uC131" }
    });
    newNoteBtn.addEventListener("click", () => {
      void (async () => {
        const query = this.inputEl.value.trim() || "\uAC80\uC0C9 \uACB0\uACFC";
        const md = formatSearchResultsMarkdown(query, results);
        const file = await createNoteFromMarkdown(this.owner.app, {
          title: `\uAC80\uC0C9 - ${query}`,
          content: md
        });
        if (file) {
          this.close();
        }
      })();
    });
    const insertBtn = buttons.createEl("button", {
      text: "\uD604\uC7AC \uB178\uD2B8\uC5D0 \uC0BD\uC785",
      cls: "vault-search-action-btn vault-search-action-insert",
      attr: { type: "button", "aria-label": "\uD604\uC7AC \uC5F4\uB824 \uC788\uB294 \uB178\uD2B8\uC5D0 \uACB0\uACFC \uBAA9\uB85D \uCD94\uAC00" }
    });
    insertBtn.addEventListener("click", () => {
      const query = this.inputEl.value.trim() || "\uAC80\uC0C9 \uACB0\uACFC";
      const md = formatSearchResultsMarkdown(query, results);
      const inserted = insertMarkdownToActiveNote(this.owner.app, md);
      if (inserted) {
        this.close();
      }
    });
  }
  renderBackendStatus(status) {
    this.statusEl.removeClass("vault-search-error");
    if (status.state === "idle") {
      this.statusEl.setText("\uBAA8\uB378 \uB300\uAE30 \uC911 \xB7 \uAC80\uC0C9 \uC2DC \uBAA8\uB378\uC744 \uB85C\uB4DC\uD569\uB2C8\uB2E4.");
    } else if (status.state === "loading_model" || status.state === "starting") {
      this.statusEl.setText("\uAC80\uC0C9 \uBAA8\uB378\uC744 \uB85C\uB4DC\uD558\uACE0 \uC788\uC2B5\uB2C8\uB2E4\u2026");
    } else if (status.state === "error") {
      this.statusEl.setText(status.error || "\uAC80\uC0C9 \uC11C\uBE44\uC2A4\uB97C \uC0AC\uC6A9\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.");
      this.statusEl.addClass("vault-search-error");
    } else if (status.state === "stopped") {
      this.statusEl.setText("\uAC80\uC0C9 \uC11C\uBE44\uC2A4\uAC00 \uC911\uC9C0\uB418\uC5B4 \uC788\uC2B5\uB2C8\uB2E4.");
    } else {
      this.statusEl.setText("");
    }
  }
};

// src/runtime-install-modal.ts
var import_obsidian11 = require("obsidian");
var RuntimeInstallModal = class extends import_obsidian11.Modal {
  constructor(app, explicitCuda, resolveChoice) {
    super(app);
    this.explicitCuda = explicitCuda;
    this.resolveChoice = resolveChoice;
  }
  settled = false;
  onOpen() {
    this.titleEl.setText("CUDA \uAC80\uC0C9 \uB7F0\uD0C0\uC784 \uC124\uCE58");
    this.contentEl.createEl("p", { text: "NVIDIA GPU\uAC00 \uAC10\uC9C0\uB410\uC9C0\uB9CC CUDA\uC6A9 PyTorch \uB7F0\uD0C0\uC784\uC774 \uC124\uCE58\uB418\uC5B4 \uC788\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4." });
    this.contentEl.createEl("p", { text: "\uCD5C\uCD08 \uC124\uCE58\uB294 \uC218 GB\uB97C \uB2E4\uC6B4\uB85C\uB4DC\uD558\uBBC0\uB85C \uB124\uD2B8\uC6CC\uD06C\uC640 PC \uC131\uB2A5\uC5D0 \uB530\uB77C \uC218 \uBD84 \uC774\uC0C1 \uAC78\uB9B4 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uC124\uCE58 \uD6C4 \uBCA1\uD130 \uC778\uB371\uC2A4\uB97C \uB2E4\uC2DC \uAD6C\uCD95\uD569\uB2C8\uB2E4." });
    if (this.explicitCuda) this.contentEl.createEl("p", { text: "CUDA\uB97C \uBA85\uC2DC\uC801\uC73C\uB85C \uC120\uD0DD\uD588\uC73C\uBBC0\uB85C \uC124\uCE58\uD558\uC9C0 \uC54A\uC73C\uBA74 \uC124\uC815\uC744 \uC801\uC6A9\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." });
    new import_obsidian11.Setting(this.contentEl).addButton((button) => button.setButtonText("\uB098\uC911\uC5D0").onClick(() => this.finish(false))).addButton((button) => button.setButtonText("\uC124\uCE58").setCta().onClick(() => this.finish(true)));
  }
  onClose() {
    this.contentEl.empty();
    if (!this.settled) {
      this.settled = true;
      this.resolveChoice(false);
    }
  }
  finish(install) {
    if (this.settled) return;
    this.settled = true;
    this.close();
    this.resolveChoice(install);
  }
};
function confirmRuntimeInstall(app, explicitCuda) {
  return new Promise((resolve4) => new RuntimeInstallModal(app, explicitCuda, resolve4).open());
}

// src/runtime-selection.ts
function selectRuntime(device, current, cpu, cuda, hasNvidiaGpu) {
  if (device === "cpu") {
    const selected2 = cpu || current;
    return selected2 ? { kind: "selected", runtime: selected2 } : { kind: "error", message: "\uC0AC\uC6A9 \uAC00\uB2A5\uD55C CPU \uAC80\uC0C9 \uB7F0\uD0C0\uC784\uC774 \uC5C6\uC2B5\uB2C8\uB2E4." };
  }
  if (current?.cudaAvailable) return { kind: "selected", runtime: current };
  if (cuda?.cudaAvailable) return { kind: "selected", runtime: cuda };
  if (!hasNvidiaGpu) {
    if (device === "cuda") {
      return { kind: "error", message: "NVIDIA GPU \uB610\uB294 \uB4DC\uB77C\uC774\uBC84\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." };
    }
    const selected2 = cpu || current;
    return selected2 ? { kind: "selected", runtime: selected2 } : { kind: "error", message: "\uC0AC\uC6A9 \uAC00\uB2A5\uD55C CPU \uAC80\uC0C9 \uB7F0\uD0C0\uC784\uC774 \uC5C6\uC2B5\uB2C8\uB2E4." };
  }
  if (device === "cuda") return { kind: "install-cuda" };
  const selected = cpu || current;
  return selected ? {
    kind: "cpu-fallback",
    runtime: selected,
    warning: "NVIDIA GPU\uAC00 \uAC10\uC9C0\uB410\uC9C0\uB9CC CUDA \uB7F0\uD0C0\uC784\uC774 \uC124\uCE58\uB418\uC9C0 \uC54A\uC544 CPU\uB97C \uC0AC\uC6A9\uD569\uB2C8\uB2E4."
  } : { kind: "install-cuda" };
}

// src/search-item-view.ts
var import_obsidian13 = require("obsidian");

// src/answer-session.ts
var import_crypto4 = require("crypto");
var AnswerSession = class {
  constructor(transport, stateChanged) {
    this.transport = transport;
    this.stateChanged = stateChanged;
  }
  generation = 0;
  disposed = false;
  history = [];
  activeRunId = null;
  conversationId = (0, import_crypto4.randomUUID)();
  pendingCalls = [];
  sessionAllowed = /* @__PURE__ */ new Set();
  lastQuery = "";
  /** Delivery certainty for the start RPC of the CURRENT active run.
   *
   * A single boolean bound to the active run id (instead of a Set of run_ids):
   * only the current run's recovery needs this knowledge, and the run_id
   * ownership check guarantees a late cleanup of a previous run can never
   * erase the new run's state. Kept while a run is approval_required (its
   * continue may still need it) and cleared on every terminal or abandoned
   * transition (complete / failed / cancelled / RUN_EXPIRED /
   * RUN_RECOVERY_LOST / clear / restore / dispose).
   */
  startDelivered = false;
  startDeliveredRunId = null;
  // Owner-token based recovery — not a shared boolean
  recoveryEpochCounter = 0;
  recoveryOwner = null;
  // Per-epoch timer/sleep state — previous owner's cleanup must not affect new owner's timer
  sleepStates = /* @__PURE__ */ new Map();
  get conversation() {
    return this.history.map((message) => ({ ...message }));
  }
  get pendingApprovalCalls() {
    return this.pendingCalls.map((call) => ({ ...call }));
  }
  get activeRun() {
    return this.activeRunId;
  }
  restore(messages) {
    void this.cancelActive();
    this.generation++;
    this.resetRecovery();
    this.history = messages.map((message) => ({ ...message }));
    this.conversationId = (0, import_crypto4.randomUUID)();
    this.sessionAllowed.clear();
    this.clearStartDelivered();
    if (!this.disposed) this.stateChanged({ kind: "idle" });
  }
  submit(value) {
    const query = value.trim();
    if (query.length < 2 || this.disposed) {
      if (!this.disposed) this.stateChanged({ kind: "idle" });
      return;
    }
    void this.cancelActive();
    this.resetRecovery();
    const generation = ++this.generation;
    this.lastQuery = query;
    const conversation = this.history.slice(-8).map((m) => ({ ...m, content: m.content.slice(0, 8e3) }));
    this.stateChanged({ kind: "retrieving" });
    void this.resolveStart(generation, query, conversation).catch(() => {
    });
  }
  decide(decisions) {
    if (this.disposed || !this.activeRunId || this.pendingCalls.length === 0)
      return;
    const runId = this.activeRunId;
    const generation = this.generation;
    for (const decision of decisions) {
      if (decision.decision !== "allow_session") continue;
      const call = this.pendingCalls.find(
        (c) => c.call_id === decision.call_id
      );
      if (call && call.call_id !== "turn_budget")
        this.sessionAllowed.add(call.tool_name);
    }
    this.stateChanged({
      kind: "tool-running",
      runId,
      calls: this.pendingApprovalCalls
    });
    void (async () => {
      try {
        const response = await this.transport.continue(runId, decisions);
        if (this.disposed || generation !== this.generation || this.activeRunId !== runId) {
          return;
        }
        await this.handleResponse(response, generation);
      } catch (error) {
        if (this.disposed || generation !== this.generation) return;
        if (this.isInstanceChanged(error)) {
          this.activeRunId = null;
          this.pendingCalls = [];
          this.clearStartDelivered(runId);
          this.stateChanged({
            kind: "unavailable",
            code: "RUN_RECOVERY_LOST",
            message: "\uBC31\uC5D4\uB4DC\uAC00 \uC7AC\uC2DC\uC791\uB418\uC5B4 \uC774\uC804 \uC2E4\uD589\uC744 \uBCF5\uAD6C\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694."
          });
          return;
        }
        if (this.isLocalBackendError(error)) {
          const recovered = await this.tryRecoverStatus(runId, generation);
          if (recovered) return;
          if (recovered === null) {
            try {
              const retry = await this.transport.continue(runId, decisions);
              if (this.disposed || generation !== this.generation || this.activeRunId !== runId)
                return;
              await this.handleResponse(retry, generation);
              return;
            } catch (retryError) {
              if (this.disposed || generation !== this.generation) return;
              if (this.isInstanceChanged(retryError)) {
                this.activeRunId = null;
                this.pendingCalls = [];
                this.clearStartDelivered(runId);
                this.stateChanged({
                  kind: "unavailable",
                  code: "RUN_RECOVERY_LOST",
                  message: "\uBC31\uC5D4\uB4DC\uAC00 \uC7AC\uC2DC\uC791\uB418\uC5B4 \uC774\uC804 \uC2E4\uD589\uC744 \uBCF5\uAD6C\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694."
                });
                return;
              }
              this.activeRunId = null;
              this.pendingCalls = [];
              this.clearStartDelivered(runId);
              this.stateChanged(this.unavailableState(retryError));
              return;
            }
          }
          this.activeRunId = null;
          this.pendingCalls = [];
          this.clearStartDelivered(runId);
          this.stateChanged(this.unavailableState(error));
          return;
        }
        this.activeRunId = null;
        this.pendingCalls = [];
        this.clearStartDelivered(runId);
        if (!this.isRunExpired(error)) {
          void this.transport.cancel(runId).catch(() => void 0);
        }
        this.stateChanged(this.unavailableState(error));
      }
    })().catch(() => {
    });
  }
  async cancelActive() {
    const runId = this.activeRunId;
    this.activeRunId = null;
    this.pendingCalls = [];
    this.resetRecovery();
    if (!runId) return false;
    this.clearStartDelivered(runId);
    try {
      await this.transport.cancel(runId);
    } catch {
    }
    return true;
  }
  clear() {
    void this.cancelActive();
    this.generation++;
    this.resetRecovery();
    this.history = [];
    this.conversationId = (0, import_crypto4.randomUUID)();
    this.sessionAllowed.clear();
    this.clearStartDelivered();
    if (!this.disposed) this.stateChanged({ kind: "idle" });
  }
  dispose() {
    void this.cancelActive();
    this.disposed = true;
    this.generation++;
    this.resetRecovery();
    this.clearStartDelivered();
  }
  /** Explicit manual recovery — for deadline-exceeded retrieving state. */
  retryStatusCheck() {
    const runId = this.activeRunId;
    const generation = this.generation;
    if (!runId || this.disposed) return;
    if (this.recoveryOwner && this.recoveryOwner.generation === generation && this.recoveryOwner.runId === runId) {
      return;
    }
    this.stateChanged({ kind: "retrieving" });
    void this.tryRecoverStatus(runId, generation).catch(() => {
    });
  }
  getSleepState(epoch) {
    let s = this.sleepStates.get(epoch);
    if (!s) {
      s = { timer: null, resolve: null };
      this.sleepStates.set(epoch, s);
    }
    return s;
  }
  cancelTimerForEpoch(epoch) {
    const state = this.sleepStates.get(epoch);
    if (!state) return;
    if (state.timer !== null) {
      clearTimeout(state.timer);
      state.timer = null;
    }
    if (state.resolve) {
      const r = state.resolve;
      state.resolve = null;
      r();
    }
    if (state.timer === null && state.resolve === null) {
      this.sleepStates.delete(epoch);
    }
  }
  resetRecovery() {
    const owner = this.recoveryOwner;
    if (owner) {
      this.cancelTimerForEpoch(owner.epoch);
      if (this.recoveryOwner?.epoch === owner.epoch) {
        this.recoveryOwner = null;
      }
    } else {
    }
  }
  sleepTrackedForEpoch(ms, epoch) {
    return new Promise((resolve4) => {
      const state = this.getSleepState(epoch);
      if (state.timer !== null) {
        clearTimeout(state.timer);
        state.timer = null;
      }
      if (state.resolve) {
        const old = state.resolve;
        state.resolve = null;
        old();
      }
      state.resolve = resolve4;
      state.timer = setTimeout(() => {
        state.timer = null;
        if (state.resolve === resolve4) {
          state.resolve = null;
        }
        if (state.timer === null && state.resolve === null) {
          this.sleepStates.delete(epoch);
        }
        resolve4();
      }, ms);
    });
  }
  // Backward compat alias - not used, will be removed if unused. Keep as no-op to avoid breaking external callers if any.
  // Intentionally removed: clearRecoveryTimer
  async resolveStart(generation, query, conversation) {
    const runId = (0, import_crypto4.randomUUID)();
    this.activeRunId = runId;
    const startParams = {
      query,
      conversation,
      session_allowed_tools: [...this.sessionAllowed],
      client_conversation_id: this.conversationId,
      run_id: runId
    };
    try {
      const response = await this.transport.start(startParams);
      this.noteStartTransportResult(runId);
      if (this.disposed || generation !== this.generation || this.activeRunId !== runId) {
        return;
      }
      await this.handleResponse(response, generation);
    } catch (error) {
      this.noteStartTransportResult(runId, error);
      if (this.disposed || generation !== this.generation) return;
      if (this.isRunExpired(error)) {
        this.activeRunId = null;
        this.clearStartDelivered(runId);
        this.stateChanged(this.expiredState());
        return;
      }
      if (this.isInstanceChanged(error)) {
        this.activeRunId = null;
        this.clearStartDelivered(runId);
        this.stateChanged({
          kind: "unavailable",
          code: "RUN_RECOVERY_LOST",
          message: "\uBC31\uC5D4\uB4DC\uAC00 \uC7AC\uC2DC\uC791\uB418\uC5B4 \uC774\uC804 \uC2E4\uD589\uC744 \uBCF5\uAD6C\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694."
        });
        return;
      }
      if (this.isLocalBackendError(error)) {
        const recovered = await this.tryRecoverStatus(runId, generation);
        if (recovered) return;
        if (recovered === null) {
          try {
            const retryResponse = await this.transport.start(startParams);
            if (this.disposed || generation !== this.generation || this.activeRunId !== runId)
              return;
            await this.handleResponse(retryResponse, generation);
            return;
          } catch (retryError) {
            if (this.disposed || generation !== this.generation) return;
            if (this.isInstanceChanged(retryError)) {
              this.activeRunId = null;
              this.clearStartDelivered(runId);
              this.stateChanged({
                kind: "unavailable",
                code: "RUN_RECOVERY_LOST",
                message: "\uBC31\uC5D4\uB4DC\uAC00 \uC7AC\uC2DC\uC791\uB418\uC5B4 \uC774\uC804 \uC2E4\uD589\uC744 \uBCF5\uAD6C\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694."
              });
              return;
            }
            this.activeRunId = null;
            this.clearStartDelivered(runId);
            this.stateChanged(this.unavailableState(retryError));
            return;
          }
        }
        this.activeRunId = null;
        this.clearStartDelivered(runId);
        this.stateChanged(this.unavailableState(error));
        return;
      }
      this.activeRunId = null;
      this.clearStartDelivered(runId);
      this.stateChanged(this.unavailableState(error));
    }
  }
  async tryRecoverStatus(runId, generation) {
    if (!this.transport.status) return false;
    if (this.recoveryOwner && this.recoveryOwner.generation === generation && this.recoveryOwner.runId === runId) {
      return true;
    }
    const epoch = ++this.recoveryEpochCounter;
    this.recoveryOwner = { epoch, generation, runId };
    let startedBackground = false;
    try {
      let status;
      let seenRun = false;
      try {
        status = await this.transport.status(runId);
        seenRun = true;
      } catch (statusError) {
        if (this.isInstanceChanged(statusError)) {
          if (!this.disposed && generation === this.generation && this.activeRunId === runId) {
            this.activeRunId = null;
            this.pendingCalls = [];
            this.clearStartDelivered(runId);
            this.stateChanged({
              kind: "unavailable",
              code: "RUN_RECOVERY_LOST",
              message: "\uBC31\uC5D4\uB4DC\uAC00 \uC7AC\uC2DC\uC791\uB418\uC5B4 \uC774\uC804 \uC2E4\uD589\uC744 \uBCF5\uAD6C\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694."
            });
          }
          return true;
        }
        if (this.isRunExpired(statusError)) {
          if (!this.disposed && generation === this.generation && this.activeRunId === runId) {
            this.activeRunId = null;
            this.pendingCalls = [];
            this.clearStartDelivered(runId);
            this.stateChanged(this.expiredState());
          }
          return true;
        }
        if (this.isLocalBackendError(statusError)) {
          status = { status: "running", run_id: runId };
        } else if (statusError instanceof BackendCallError && statusError.code === "RUN_NOT_FOUND") {
          if (this.isStartDelivered(runId)) {
            if (!this.disposed && generation === this.generation && this.activeRunId === runId) {
              this.activeRunId = null;
              this.pendingCalls = [];
              this.clearStartDelivered(runId);
              this.stateChanged({
                kind: "unavailable",
                code: "RUN_NOT_FOUND",
                message: "\uC2E4\uD589 \uC0C1\uD0DC\uB97C \uD655\uC778\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694."
              });
            }
            return true;
          }
          return null;
        } else {
          return false;
        }
      }
      if (this.disposed || generation !== this.generation || this.activeRunId !== runId) {
        return true;
      }
      if (!this.recoveryOwner || this.recoveryOwner.epoch !== epoch) {
        return true;
      }
      switch (status.status) {
        case "complete":
          await this.handleResponse(
            {
              status: "complete",
              run_id: status.run_id,
              result: status.result
            },
            generation
          );
          return true;
        case "approval_required":
          await this.handleResponse(
            {
              status: "approval_required",
              run_id: status.run_id,
              expires_at: status.expires_at,
              calls: status.calls
            },
            generation
          );
          return true;
        case "failed":
          if (this.recoveryOwner?.epoch !== epoch) return true;
          this.activeRunId = null;
          this.pendingCalls = [];
          this.clearStartDelivered(runId);
          this.stateChanged({
            kind: "unavailable",
            code: status.code,
            message: status.message
          });
          return true;
        case "cancelled":
          if (this.recoveryOwner?.epoch !== epoch) return true;
          this.activeRunId = null;
          this.pendingCalls = [];
          this.clearStartDelivered(runId);
          this.stateChanged({
            kind: "unavailable",
            code: "ANSWER_CANCELLED",
            message: "\uC2E4\uD589\uC774 \uCDE8\uC18C\uB418\uC5C8\uC2B5\uB2C8\uB2E4."
          });
          return true;
        case "running": {
          const deadline = Date.now() + 55e3;
          let attempt = 0;
          while (Date.now() < deadline) {
            if (this.disposed || generation !== this.generation || this.activeRunId !== runId) {
              return true;
            }
            if (!this.recoveryOwner || this.recoveryOwner.epoch !== epoch) {
              return true;
            }
            await this.sleepTrackedForEpoch(500, epoch);
            if (this.disposed || generation !== this.generation || this.activeRunId !== runId) {
              return true;
            }
            if (!this.recoveryOwner || this.recoveryOwner.epoch !== epoch) {
              return true;
            }
            try {
              const polled = await this.transport.status(runId);
              seenRun = true;
              if (polled.status !== "running") {
                if (!this.recoveryOwner || this.recoveryOwner.epoch !== epoch)
                  return true;
                if (this.disposed || generation !== this.generation || this.activeRunId !== runId)
                  return true;
                if (polled.status === "complete" || polled.status === "approval_required") {
                  await this.handleResponse(
                    polled,
                    generation
                  );
                  return true;
                }
                if (polled.status === "failed" || polled.status === "cancelled") {
                  const code = polled.code || (polled.status === "cancelled" ? "ANSWER_CANCELLED" : "BACKEND_ERROR");
                  const msg = polled.message || (polled.status === "cancelled" ? "\uC2E4\uD589\uC774 \uCDE8\uC18C\uB418\uC5C8\uC2B5\uB2C8\uB2E4." : "\uC2E4\uD589\uC774 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.");
                  this.activeRunId = null;
                  this.pendingCalls = [];
                  this.clearStartDelivered(runId);
                  this.stateChanged({
                    kind: "unavailable",
                    code,
                    message: msg
                  });
                  return true;
                }
              }
              attempt = 0;
            } catch (polledError) {
              if (this.isInstanceChanged(polledError)) {
                if (!this.recoveryOwner || this.recoveryOwner.epoch !== epoch)
                  return true;
                this.activeRunId = null;
                this.pendingCalls = [];
                this.clearStartDelivered(runId);
                this.stateChanged({
                  kind: "unavailable",
                  code: "RUN_RECOVERY_LOST",
                  message: "\uBC31\uC5D4\uB4DC\uAC00 \uC7AC\uC2DC\uC791\uB418\uC5B4 \uC2E4\uD589 \uC0C1\uD0DC\uB97C \uD655\uC778\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4."
                });
                return true;
              }
              if (this.isLocalBackendError(polledError)) {
                const backoff = Math.min(1e3 * 1.5 ** attempt, 2e3);
                attempt++;
                await this.sleepTrackedForEpoch(backoff, epoch);
                continue;
              }
              if (this.isRunExpired(polledError)) {
                if (!this.recoveryOwner || this.recoveryOwner.epoch !== epoch)
                  return true;
                this.activeRunId = null;
                this.pendingCalls = [];
                this.clearStartDelivered(runId);
                this.stateChanged(this.expiredState());
                return true;
              }
              if (polledError instanceof BackendCallError && polledError.code === "RUN_NOT_FOUND") {
                if (!seenRun && !this.isStartDelivered(runId)) return null;
                if (!this.recoveryOwner || this.recoveryOwner.epoch !== epoch)
                  return true;
                this.activeRunId = null;
                this.pendingCalls = [];
                this.clearStartDelivered(runId);
                this.stateChanged({
                  kind: "unavailable",
                  code: "RUN_NOT_FOUND",
                  message: "\uC2E4\uD589 \uC0C1\uD0DC\uB97C \uD655\uC778\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694."
                });
                return true;
              }
              if (!this.recoveryOwner || this.recoveryOwner.epoch !== epoch)
                return true;
              this.activeRunId = null;
              this.pendingCalls = [];
              this.clearStartDelivered(runId);
              this.stateChanged(this.unavailableState(polledError));
              return true;
            }
          }
          if (!this.recoveryOwner || this.recoveryOwner.epoch !== epoch)
            return true;
          if (this.disposed || generation !== this.generation || this.activeRunId !== runId)
            return true;
          if (!seenRun && !this.isStartDelivered(runId)) {
            return null;
          }
          if (!seenRun) {
            this.activeRunId = null;
            this.pendingCalls = [];
            this.clearStartDelivered(runId);
            this.stateChanged({
              kind: "unavailable",
              code: "RUN_NOT_FOUND",
              message: "\uC2E4\uD589 \uC0C1\uD0DC\uB97C \uD655\uC778\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694."
            });
            return true;
          }
          this.stateChanged({ kind: "retrieving" });
          startedBackground = true;
          void (async () => {
            try {
              while (!this.disposed && generation === this.generation && this.activeRunId === runId) {
                if (!this.recoveryOwner || this.recoveryOwner.epoch !== epoch)
                  break;
                await this.sleepTrackedForEpoch(5e3, epoch);
                if (this.disposed || generation !== this.generation || this.activeRunId !== runId)
                  break;
                if (!this.recoveryOwner || this.recoveryOwner.epoch !== epoch)
                  break;
                try {
                  const polled = await this.transport.status(runId);
                  if (polled.status !== "running") {
                    if (!this.recoveryOwner || this.recoveryOwner.epoch !== epoch)
                      break;
                    if (this.disposed || generation !== this.generation || this.activeRunId !== runId)
                      break;
                    if (polled.status === "complete" || polled.status === "approval_required") {
                      await this.handleResponse(
                        polled,
                        generation
                      );
                      break;
                    }
                    if (polled.status === "failed" || polled.status === "cancelled") {
                      const code = polled.code || (polled.status === "cancelled" ? "ANSWER_CANCELLED" : "BACKEND_ERROR");
                      const msg = polled.message || (polled.status === "cancelled" ? "\uC2E4\uD589\uC774 \uCDE8\uC18C\uB418\uC5C8\uC2B5\uB2C8\uB2E4." : "\uC2E4\uD589\uC774 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.");
                      this.activeRunId = null;
                      this.pendingCalls = [];
                      this.clearStartDelivered(runId);
                      this.stateChanged({
                        kind: "unavailable",
                        code,
                        message: msg
                      });
                      break;
                    }
                  }
                } catch (bgError) {
                  if (this.isInstanceChanged(bgError)) {
                    if (!this.recoveryOwner || this.recoveryOwner.epoch !== epoch)
                      break;
                    this.activeRunId = null;
                    this.pendingCalls = [];
                    this.clearStartDelivered(runId);
                    this.stateChanged({
                      kind: "unavailable",
                      code: "RUN_RECOVERY_LOST",
                      message: "\uBC31\uC5D4\uB4DC\uAC00 \uC7AC\uC2DC\uC791\uB418\uC5B4 \uC2E4\uD589 \uC0C1\uD0DC\uB97C \uD655\uC778\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4."
                    });
                    break;
                  }
                  if (this.isLocalBackendError(bgError)) {
                    continue;
                  }
                  if (this.isRunExpired(bgError)) {
                    if (!this.recoveryOwner || this.recoveryOwner.epoch !== epoch)
                      break;
                    this.activeRunId = null;
                    this.pendingCalls = [];
                    this.clearStartDelivered(runId);
                    this.stateChanged(this.expiredState());
                    break;
                  }
                  if (!this.recoveryOwner || this.recoveryOwner.epoch !== epoch)
                    break;
                  this.activeRunId = null;
                  this.pendingCalls = [];
                  this.clearStartDelivered(runId);
                  this.stateChanged(this.unavailableState(bgError));
                  break;
                }
              }
            } finally {
              if (this.recoveryOwner?.epoch === epoch) {
                this.recoveryOwner = null;
                this.cancelTimerForEpoch(epoch);
              } else {
                this.cancelTimerForEpoch(epoch);
              }
            }
          })().catch(() => {
            try {
              if (this.recoveryOwner?.epoch === epoch) {
                this.recoveryOwner = null;
              }
              this.cancelTimerForEpoch(epoch);
            } catch {
            }
          });
          return true;
        }
        default:
          return null;
      }
    } finally {
      if (!startedBackground) {
        if (this.recoveryOwner?.epoch === epoch) {
          this.recoveryOwner = null;
          this.cancelTimerForEpoch(epoch);
        } else {
          this.cancelTimerForEpoch(epoch);
        }
      }
    }
  }
  noteStartTransportResult(runId, error) {
    if (this.activeRunId !== runId) return;
    if (error === void 0) {
      this.markStartDelivered(runId);
      return;
    }
    if (error instanceof BackendCallError && error.details && typeof error.details === "object") {
      const stage = error.details.stage;
      if (stage === "read" || stage === "close" || stage === "timeout") {
        this.markStartDelivered(runId);
      }
    }
  }
  markStartDelivered(runId) {
    this.startDelivered = true;
    this.startDeliveredRunId = runId;
  }
  clearStartDelivered(runId) {
    if (runId === void 0 || this.startDeliveredRunId === runId) {
      this.startDelivered = false;
      this.startDeliveredRunId = null;
    }
  }
  isStartDelivered(runId) {
    return this.startDelivered && this.startDeliveredRunId === runId;
  }
  isRunExpired(error) {
    return error instanceof BackendCallError && error.code === "RUN_EXPIRED";
  }
  expiredState() {
    return {
      kind: "unavailable",
      code: "RUN_EXPIRED",
      message: "\uC774\uC804 \uC2E4\uD589\uC774 \uB9CC\uB8CC\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC9C8\uBB38\uD574 \uC8FC\uC138\uC694."
    };
  }
  isLocalBackendError(error) {
    if (error instanceof BackendCallError) {
      return error.code === "LOCAL_BACKEND_UNAVAILABLE" || error.code === "LOCAL_BACKEND_TIMEOUT" || error.code.startsWith("LOCAL_BACKEND") || error.code === "BACKEND_CONNECTION_FAILED";
    }
    return false;
  }
  isInstanceChanged(error) {
    if (error instanceof BackendCallError && error.details && typeof error.details === "object") {
      const d = error.details;
      return d.instanceChanged === true || d.pidChanged === true || d.startedAtChanged === true;
    }
    return false;
  }
  isPidChanged(error) {
    return this.isInstanceChanged(error);
  }
  async handleResponse(response, generation) {
    if (this.disposed || generation !== this.generation) return;
    const status = response.status;
    if (status === "running") {
      const runId = response.run_id || this.activeRunId;
      if (!runId) return;
      this.activeRunId = runId;
      await this.tryRecoverStatus(runId, generation);
      return;
    }
    if (response.status === "approval_required") {
      this.activeRunId = response.run_id;
      this.pendingCalls = response.calls;
      this.stateChanged({
        kind: "tool-approval",
        runId: response.run_id,
        calls: this.pendingApprovalCalls
      });
      return;
    }
    if (response.status !== "complete" || !response.result) return;
    const completedRunId = response.run_id ?? null;
    this.activeRunId = null;
    this.pendingCalls = [];
    if (completedRunId) {
      this.clearStartDelivered(completedRunId);
    } else {
      this.clearStartDelivered();
    }
    const result = response.result;
    this.history.push({ role: "user", content: this.lastQuery });
    this.history.push({ role: "assistant", content: result.answer });
    this.stateChanged({ kind: "answer", result });
  }
  unavailableState(error) {
    const backendError = error instanceof BackendCallError ? error : void 0;
    const details = backendError?.details;
    const evidence = details && typeof details === "object" && "evidence" in details && Array.isArray(details.evidence) ? details.evidence : void 0;
    const raw = error instanceof Error ? error.message : String(error);
    const unsafe = /ECONNRESET|EPIPE|ECONNABORTED|ETIMEDOUT|WinError\s+\d+|socket/i.test(
      raw
    );
    const message = unsafe ? "\uB85C\uCEEC \uBC31\uC5D4\uB4DC \uC5F0\uACB0\uC774 \uB04A\uC5B4\uC84C\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." : raw;
    return {
      kind: "unavailable",
      code: backendError?.code,
      message,
      evidence
    };
  }
};

// src/tool-approval-renderer.ts
function formatArguments(arguments_) {
  try {
    return JSON.stringify(arguments_, null, 2);
  } catch {
    return String(arguments_);
  }
}
function renderToolApprovalCard(container, call, callbacks) {
  const card = container.createDiv({ cls: "vault-tool-approval" });
  const head = card.createDiv({ cls: "vault-tool-approval-head" });
  const title = head.createDiv({ cls: "vault-tool-approval-title" });
  title.createEl("span", {
    text: `${call.server_name} \xB7 ${call.display_name}`,
    cls: "vault-tool-approval-name"
  });
  const badge = title.createEl("span", {
    text: "\uC2E4\uD589 \uC2B9\uC778 \uD544\uC694",
    cls: "vault-tool-approval-badge"
  });
  badge.setAttribute("aria-label", "\uB3C4\uAD6C \uC2E4\uD589 \uC2B9\uC778 \uB300\uAE30");
  if (call.description) {
    card.createDiv({
      cls: "vault-tool-approval-description",
      text: call.description
    });
  }
  const details = card.createEl("details", {
    cls: "vault-tool-approval-args"
  });
  details.createEl("summary", { text: "\uC778\uC790 \uD655\uC778" });
  const pre = details.createEl("pre", {
    cls: "vault-tool-approval-args-body",
    attr: { "aria-label": "\uB3C4\uAD6C \uD638\uCD9C \uC778\uC790" }
  });
  pre.setText(formatArguments(call.arguments));
  const statusNote = card.createDiv({
    cls: "vault-tool-approval-description vault-tool-approval-status"
  });
  const actions = card.createDiv({ cls: "vault-tool-approval-actions" });
  let settled = false;
  const guard = (_button, decision) => {
    if (settled) return;
    settled = true;
    for (const child of Array.from(actions.querySelectorAll("button"))) {
      child.disabled = true;
    }
    const label = decision.decision === "allow_once" ? "\uC120\uD0DD\uB428: \uD55C \uBC88 \uD5C8\uC6A9" : decision.decision === "allow_session" ? "\uC120\uD0DD\uB428: \uC774 \uB300\uD654\uC5D0\uC11C \uD5C8\uC6A9" : "\uC120\uD0DD\uB428: \uAC70\uBD80";
    statusNote.setText(label);
    callbacks.onDecide(decision);
  };
  const once = actions.createEl("button", {
    text: "\uD55C \uBC88 \uD5C8\uC6A9",
    cls: "mod-cta",
    attr: {
      type: "button",
      "aria-label": `${call.display_name} \uB3C4\uAD6C\uB97C \uD55C \uBC88\uB9CC \uC2E4\uD589 \uD5C8\uC6A9`
    }
  });
  once.addEventListener(
    "click",
    () => guard(once, { call_id: call.call_id, decision: "allow_once" })
  );
  const session = actions.createEl("button", {
    text: "\uC774 \uB300\uD654\uC5D0\uC11C \uD5C8\uC6A9",
    attr: {
      type: "button",
      "aria-label": `${call.display_name} \uB3C4\uAD6C\uB97C \uD604\uC7AC \uB300\uD654 \uB0B4\uB0B4 \uD5C8\uC6A9`
    }
  });
  session.addEventListener(
    "click",
    () => guard(session, { call_id: call.call_id, decision: "allow_session" })
  );
  const reject = actions.createEl("button", {
    text: "\uAC70\uBD80",
    attr: {
      type: "button",
      "aria-label": `${call.display_name} \uB3C4\uAD6C \uC2E4\uD589 \uAC70\uBD80`
    }
  });
  reject.addEventListener(
    "click",
    () => guard(reject, { call_id: call.call_id, decision: "reject" })
  );
}
function renderTurnBudgetCard(container, call, callbacks) {
  const card = container.createDiv({ cls: "vault-tool-approval" });
  const head = card.createDiv({ cls: "vault-tool-approval-head" });
  const title = head.createDiv({ cls: "vault-tool-approval-title" });
  title.createEl("span", {
    text: "\uC870\uC0AC \uD55C\uB3C4 \uB3C4\uB2EC",
    cls: "vault-tool-approval-name"
  });
  const badge = title.createEl("span", {
    text: "\uC120\uD0DD \uD544\uC694",
    cls: "vault-tool-approval-badge"
  });
  badge.setAttribute("aria-label", "\uC870\uC0AC \uACC4\uC18D \uC5EC\uBD80 \uC120\uD0DD \uB300\uAE30");
  card.createDiv({
    cls: "vault-tool-approval-description",
    text: call.description || "\uC870\uC0AC \uD55C\uB3C4\uC5D0 \uB3C4\uB2EC\uD588\uC2B5\uB2C8\uB2E4. \uC870\uC0AC\uB97C \uB354 \uD560\uAE4C\uC694, \uC544\uB2C8\uBA74 \uC9C0\uAE08\uAE4C\uC9C0 \uBAA8\uC740 \uC790\uB8CC\uB85C \uB2F5\uBCC0\uD560\uAE4C\uC694?"
  });
  const turns = Number(call.arguments?.turns ?? 0);
  const sources = Number(call.arguments?.sources ?? 0);
  card.createDiv({
    cls: "vault-tool-approval-description",
    text: `\uC9C0\uAE08\uAE4C\uC9C0 \uC870\uC0AC ${turns}\uD134 \xB7 \uADFC\uAC70 ${sources}\uAC74`
  });
  const atHardCap = call.arguments?.at_hard_cap === true;
  if (atHardCap) {
    const hardMax = Number(call.arguments?.hard_max_turns ?? 0);
    card.createDiv({
      cls: "vault-tool-approval-description",
      text: hardMax ? `\uC870\uC0AC \uD55C\uB3C4 \uC0C1\uD55C(${hardMax}\uD134)\uC5D0 \uB3C4\uB2EC\uD574 \uB354 \uB298\uB9B4 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.` : "\uC870\uC0AC \uD55C\uB3C4 \uC0C1\uD55C\uC5D0 \uB3C4\uB2EC\uD574 \uB354 \uB298\uB9B4 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4."
    });
  }
  const actions = card.createDiv({ cls: "vault-tool-approval-actions" });
  let settled = false;
  const guard = (decision) => {
    if (settled) return;
    settled = true;
    for (const child of Array.from(actions.querySelectorAll("button"))) {
      child.disabled = true;
    }
    callbacks.onDecide(decision);
  };
  const extend = atHardCap ? null : actions.createEl("button", {
    text: "\uACC4\uC18D \uC870\uC0AC",
    cls: "mod-cta",
    attr: {
      type: "button",
      "aria-label": "\uC870\uC0AC \uD69F\uC218\uB97C \uB298\uB824 \uACC4\uC18D \uC870\uC0AC\uD569\uB2C8\uB2E4"
    }
  });
  extend?.addEventListener(
    "click",
    () => guard({ call_id: call.call_id, decision: "extend" })
  );
  const answerNow = actions.createEl("button", {
    text: "\uC9C0\uAE08 \uB2F5\uBCC0",
    cls: atHardCap ? "mod-cta" : void 0,
    attr: {
      type: "button",
      "aria-label": "\uC9C0\uAE08\uAE4C\uC9C0 \uBAA8\uC740 \uC790\uB8CC\uB85C \uB2F5\uBCC0\uD569\uB2C8\uB2E4"
    }
  });
  answerNow.addEventListener(
    "click",
    () => guard({ call_id: call.call_id, decision: "answer_now" })
  );
  const cancel = actions.createEl("button", {
    text: "\uCDE8\uC18C",
    attr: { type: "button", "aria-label": "\uC870\uC0AC\uC640 \uB2F5\uBCC0\uC744 \uCDE8\uC18C\uD569\uB2C8\uB2E4" }
  });
  cancel.addEventListener("click", () => {
    if (settled) return;
    settled = true;
    for (const child of Array.from(actions.querySelectorAll("button"))) {
      child.disabled = true;
    }
    callbacks.onCancel();
  });
}
function isTurnBudgetCall(call) {
  return call.call_id === "turn_budget" && call.annotations?.kind === "turn_budget";
}
function renderToolRunning(container, calls, onCancel) {
  const block = container.createDiv({ cls: "vault-tool-running" });
  const label = block.createDiv({ cls: "vault-ai-search-thinking" });
  const names = calls.map((call) => call.display_name).join(", ");
  label.setText(`\uB3C4\uAD6C \uC2E4\uD589 \uC911\u2026 ${names}`);
  const cancel = block.createEl("button", {
    text: "\uCDE8\uC18C",
    attr: { type: "button", "aria-label": "\uB3C4\uAD6C \uC2E4\uD589 \uCDE8\uC18C" }
  });
  cancel.addEventListener("click", () => {
    cancel.disabled = true;
    onCancel();
  });
  return block;
}
function renderToolActivity(container, entries) {
  if (!entries.length) return;
  const details = container.createEl("details", {
    cls: "vault-tool-activity"
  });
  details.createEl("summary", {
    text: `\uB3C4\uAD6C \uC0AC\uC6A9 (${entries.length})`
  });
  const list = details.createDiv({ cls: "vault-tool-activity-list" });
  for (const entry of entries) {
    const row = list.createDiv({ cls: "vault-tool-activity-row" });
    const statusLabel = entry.status === "success" ? "\uC131\uACF5" : entry.status === "error" ? "\uC624\uB958" : entry.status === "rejected" ? "\uAC70\uBD80\uB428" : "\uCDE8\uC18C\uB428";
    row.createEl("span", {
      text: `${entry.toolName}${entry.serverName ? ` \xB7 ${entry.serverName}` : ""} \xB7 ${statusLabel}`,
      cls: `vault-tool-activity-status vault-tool-activity-${entry.status}`
    });
    if (typeof entry.durationMs === "number") {
      row.createEl("span", {
        text: `${entry.durationMs}ms`,
        cls: "vault-tool-activity-duration"
      });
    }
    if (entry.truncated) {
      row.createEl("span", {
        text: "\uC798\uB9BC",
        cls: "vault-tool-activity-truncated"
      });
    }
  }
}

// src/icons.ts
var import_obsidian12 = require("obsidian");
var ICON_LIGHTNING = "vault-search-lightning";
var ICON_HISTORY = "vault-search-history";
var LIGHTNING_BOLT = '<polygon points="54.2 8.3 12.5 58.3 50 58.3 45.8 91.7 87.5 41.7 50 41.7 54.2 8.3" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>';
var HISTORY_CLOCK = '<path d="M12.5 50a37.5 37.5 0 1 0 37.5-37.5 40.6 40.6 0 0 0-28.1 11.4L12.5 33.3" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M12.5 12.5v20.8h20.8" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M50 29.2v20.8l16.7 8.3" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>';
function registerLightningIcon() {
  (0, import_obsidian12.addIcon)(ICON_LIGHTNING, LIGHTNING_BOLT);
  (0, import_obsidian12.addIcon)(ICON_HISTORY, HISTORY_CLOCK);
}

// src/search-item-view.ts
var ANSWER_TRANSPORT_MARGIN_MS = 2e3;
var INPUT_MAX_HEIGHT = 200;
function mergeCitations(current, next) {
  if (!next.length) return current ?? [];
  if (!current?.length) return [...next];
  const merged = /* @__PURE__ */ new Map();
  for (const citation of current) merged.set(citation.id, citation);
  for (const citation of next) merged.set(citation.id, citation);
  return [...merged.values()];
}
var SAMPLE_ANSWER = [
  "## 5. \uD604\uC7AC \uC6B4\uC601 \uC774\uC288",
  "",
  "2026\uB144 7\uC6D4 \uAE30\uC900 \uC124\uCE58 \uC774\uD6C4\uC758 \uC8FC\uB41C \uACFC\uC81C\uB294 \uB2E4\uC74C\uACFC \uAC19\uC2B5\uB2C8\uB2E4. [S1]",
  "",
  "1. \uC77C\uBC18 \uCC28\uB7C9 \uBD88\uBC95\uC8FC\uCC28",
  "   - \uC9C0\uC0C1 \uCDA9\uC804\uC18C \uC55E \uC77C\uBC18\uCC28\uB7C9 \uC8FC\uCC28 \uB2E8\uC18D\uC744 \uACC4\uC18D\uD558\uACE0 \uC788\uC2B5\uB2C8\uB2E4. [S2]",
  "   - \uC804\uAE30\uCC28\uB9CC \uC9C0\uC0C1 \uCDA9\uC804\uC18C\uC5D0 \uB4E4\uC5B4\uC62C \uC218 \uC788\uB3C4\uB85D \uD558\uB294 \uBC29\uC548\uC774 \uAC80\uD1A0\uB410\uC2B5\uB2C8\uB2E4.",
  "1. \uD6C4\uBB38 \uC8FC\uBCC0 \uC8FC\uCC28\uAD00\uB9AC",
  "   - \uD6C4\uBB38 \uCDA9\uC804\uC18C \uC8FC\uBCC0\uC758 \uC784\uC2DC\uC8FC\uCC28\uAD6C\uC5ED \uC124\uC815\uC744 \uAC80\uD1A0 \uC911\uC785\uB2C8\uB2E4.",
  "1. \uACF5\uC0AC \uB9C8\uBB34\uB9AC",
  "   - 2026\uB144 7\uC6D4 9\uC77C \uAE30\uC900 \uCDA9\uC804\uC18C \uACF5\uC0AC \uAD00\uB828 \uD3D0\uC790\uC7AC \uC815\uB9AC \uD544\uC694\uC0AC\uD56D\uC774 \uD655\uC778\uB410\uC2B5\uB2C8\uB2E4.",
  "1. \uBCF4\uD5D8",
  "   - \uC0AC\uACE0\uBC30\uC0C1\uCC45\uC784\uBCF4\uD5D8 \uAC00\uC785\uC744 \uD655\uC778\uD588\uC2B5\uB2C8\uB2E4. [S3]",
  "",
  "### \uCCB4\uD06C\uB9AC\uC2A4\uD2B8",
  "",
  "- [ ] \uC815\uAE30 \uC810\uAC80 \uC77C\uC815 \uD655\uC815",
  "- [x] \uC8FC\uBBFC \uACF5\uC9C0 \uBC30\uD3EC",
  "- [ ] \uBCF4\uD5D8 \uC99D\uAD8C \uC7AC\uD655\uC778"
].join("\n");
var SAMPLE_CITATIONS = [
  {
    id: "S1",
    file_path: "5_Wiki/issues/apt/\uC804\uAE30\uCC28_\uCDA9\uC804\uC18C_\uC6B4\uC601_\uD604\uD669.md",
    start_line: 12,
    heading_path: ["\uC694\uC57D"],
    rank: 1,
    score: 0.05
  },
  {
    id: "S2",
    file_path: "5_Wiki/issues/apt/\uC804\uAE30\uCC28_\uCDA9\uC804\uC18C_\uC8FC\uCC28_\uAD00\uB9AC.md",
    start_line: 8,
    heading_path: ["\uD604\uC7AC \uC0C1\uD0DC"],
    rank: 2,
    score: 0.04
  },
  {
    id: "S3",
    file_path: "5_Wiki/issues/apt/\uC804\uAE30\uCC28_\uCDA9\uC804\uC18C_\uBCF4\uD5D8.md",
    start_line: 5,
    heading_path: ["\uBCF4\uD5D8"],
    rank: 3,
    score: 0.03
  }
];
var VaultSearchItemView = class extends import_obsidian13.ItemView {
  constructor(viewLeaf, owner) {
    super(viewLeaf);
    this.owner = owner;
  }
  listeners = [];
  inputEl;
  statusEl;
  answerEl;
  providerEl;
  session;
  modelSelect;
  effortSelect;
  pendingEl = null;
  lastQuery = "";
  historyButton;
  historyPopover = null;
  /** Full transcript of the current panel session (raw [S#] markers) — the
   *  source for history saves. Reset on 지우기 / history load. */
  transcript = [];
  sessionCreated = "";
  sessionTitle = "";
  lastCitations = null;
  /** Safe tool-activity metadata of the latest answer (history saves this —
   *  raw arguments/results never reach the transcript). */
  lastToolActivity = [];
  lastGroundingKind;
  /** Close the history popover when clicking anywhere outside it. */
  onDocClick = (event) => {
    const target = event.target;
    if (target && this.historyButton?.contains(target)) return;
    if (this.historyPopover && !this.historyPopover.contains(target)) {
      this.hideHistoryPopover();
    }
  };
  getViewType() {
    return VIEW_TYPE_VAULT_AI_SEARCH;
  }
  getDisplayText() {
    return "AI Vault Search";
  }
  getIcon() {
    return ICON_LIGHTNING;
  }
  getState() {
    return {};
  }
  async setState(state, result) {
    await super.setState(state, result);
  }
  async onOpen() {
    this.owner.registerAiView(this);
    this.contentEl.empty();
    this.contentEl.addClass("vault-ai-search-view");
    const header = this.contentEl.createDiv({ cls: "vault-ai-search-header" });
    header.createEl("h2", { text: "AI Vault Search" });
    this.providerEl = header.createDiv({ cls: "vault-ai-search-provider" });
    this.historyButton = header.createEl("button", {
      cls: "vault-ai-search-history-button",
      attr: { type: "button", "aria-label": "AI Vault Search \uD788\uC2A4\uD1A0\uB9AC" }
    });
    (0, import_obsidian13.setIcon)(this.historyButton, ICON_HISTORY);
    this.historyButton.addEventListener("click", () => {
      void this.toggleHistoryPopover();
    });
    document.addEventListener("mousedown", this.onDocClick, true);
    this.statusEl = this.contentEl.createDiv({ cls: "vault-ai-search-status" });
    this.answerEl = this.contentEl.createDiv({ cls: "vault-ai-search-answer" });
    this.session = new AnswerSession(
      this.buildTransport(),
      (state) => this.renderAnswerState(state)
    );
    const footer = this.contentEl.createDiv({ cls: "vault-ai-search-footer" });
    this.inputEl = footer.createEl("textarea", {
      cls: "vault-ai-search-input",
      attr: {
        rows: "2",
        placeholder: "\uBCFC\uD2B8\uC5D0 \uC9C8\uBB38\uD558\uAE30\u2026",
        title: "Enter: \uC804\uC1A1 \xB7 Shift+Enter: \uC904\uBC14\uAFC8",
        "aria-label": "AI Vault Search query"
      }
    });
    const composerBar = footer.createDiv({
      cls: "vault-ai-search-composer-bar"
    });
    composerBar.createEl("span", {
      text: "\uBAA8\uB378",
      cls: "vault-ai-search-model-label"
    });
    this.modelSelect = composerBar.createEl("select", {
      cls: "vault-ai-search-model-select",
      attr: { "aria-label": "\uB2F5\uBCC0 \uBAA8\uB378 (\uC990\uACA8\uCC3E\uAE30)" }
    });
    composerBar.createEl("span", {
      text: "\uCD94\uB860",
      cls: "vault-ai-search-model-label"
    });
    this.effortSelect = composerBar.createEl("select", {
      cls: "vault-ai-search-model-select vault-ai-search-effort-select",
      attr: { "aria-label": "\uCD94\uB860 \uAC15\uB3C4 (reasoning effort)" }
    });
    const onEffortChange = async () => {
      const value = this.effortSelect.value;
      if (value) {
        this.effortSelect.disabled = true;
        try {
          await this.owner.setAnswerReasoningEffort(value);
        } catch (error) {
          new import_obsidian13.Notice(
            `\uCD94\uB860 \uAC15\uB3C4 \uC124\uC815 \uC2E4\uD328: ${error instanceof Error ? error.message : String(error)}`,
            8e3
          );
          this.refreshModelSelector();
        } finally {
          this.effortSelect.disabled = false;
        }
      }
    };
    this.effortSelect.addEventListener("change", onEffortChange);
    this.listeners.push(
      () => this.effortSelect.removeEventListener("change", onEffortChange)
    );
    composerBar.createEl("span", {
      text: "Enter: \uC804\uC1A1 \xB7 Shift+Enter: \uC904\uBC14\uAFC8",
      cls: "vault-ai-search-composer-hint"
    });
    const spacer = composerBar.createDiv({
      cls: "vault-ai-search-composer-spacer"
    });
    const submit = composerBar.createEl("button", {
      text: "\uC9C8\uBB38",
      cls: "mod-cta",
      attr: { type: "button" }
    });
    const clear = composerBar.createEl("button", {
      text: "\uC9C0\uC6B0\uAE30",
      attr: { type: "button" }
    });
    const submitQuery = () => {
      const query = this.inputEl.value;
      if (query.trim().length < 2) return;
      if (!this.owner.settings.answerModel) {
        new import_obsidian13.Notice("\uB2F5\uBCC0 \uBAA8\uB378\uC744 \uBA3C\uC800 \uC120\uD0DD\uD574 \uC8FC\uC138\uC694. (\uC124\uC815\uC5D0\uC11C \u2605\uB85C \uC9C0\uC815)");
        return;
      }
      this.submitQuestion(query);
      this.inputEl.value = "";
      this.autoGrowInput();
    };
    submit.addEventListener("click", submitQuery);
    this.listeners.push(() => submit.removeEventListener("click", submitQuery));
    const onKeyDown = (event) => {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        submitQuery();
      }
    };
    this.inputEl.addEventListener("keydown", onKeyDown);
    this.listeners.push(
      () => this.inputEl.removeEventListener("keydown", onKeyDown)
    );
    const onInput = () => this.autoGrowInput();
    this.inputEl.addEventListener("input", onInput);
    this.listeners.push(
      () => this.inputEl.removeEventListener("input", onInput)
    );
    const clearQuery = () => {
      this.lastQuery = "";
      this.inputEl.value = "";
      this.autoGrowInput();
      this.session.clear();
      this.answerEl.empty();
      this.pendingEl = null;
      this.transcript = [];
      this.sessionCreated = "";
      this.sessionTitle = "";
      this.lastCitations = null;
      this.lastToolActivity = [];
      this.lastGroundingKind = void 0;
      this.hideHistoryPopover();
    };
    clear.addEventListener("click", clearQuery);
    this.listeners.push(() => clear.removeEventListener("click", clearQuery));
    void spacer;
    const onModelChange = async () => {
      const [provider, model] = this.modelSelect.value.split("::", 2);
      if (provider && model) {
        this.modelSelect.disabled = true;
        try {
          await this.owner.setAnswerModel(provider, model);
        } catch (error) {
          new import_obsidian13.Notice(
            `\uBAA8\uB378 \uBCC0\uACBD \uC2E4\uD328: ${error instanceof Error ? error.message : String(error)}`,
            8e3
          );
          this.refreshModelSelector();
        } finally {
          this.modelSelect.disabled = false;
        }
      }
    };
    this.modelSelect.addEventListener("change", onModelChange);
    this.listeners.push(
      () => this.modelSelect.removeEventListener("change", onModelChange)
    );
    this.inputEl.value = "";
    this.autoGrowInput();
    this.refreshModelSelector();
    this.renderBackendStatus(this.owner.backend.status);
    this.inputEl.focus();
  }
  async onClose() {
    this.session?.dispose();
    document.removeEventListener("mousedown", this.onDocClick, true);
    this.hideHistoryPopover();
    for (const remove of this.listeners.splice(0)) remove();
    this.owner.unregisterAiView(this);
    this.contentEl.empty();
  }
  updateBackendStatus(status) {
    if (this.statusEl) this.renderBackendStatus(status);
  }
  /** Re-populate the footer model selector from the owner's favorite list
   *  (called on open and whenever settings/models change externally). No
   *  model is presumed: with nothing chosen and no usable favorites the
   *  selector shows a placeholder and the header says 모델 미선택. */
  refreshModelSelector() {
    if (!this.modelSelect) return;
    const options = this.owner.getAnswerModelOptions();
    const currentProvider = this.owner.settings.answerProvider;
    const current = this.owner.settings.answerModel;
    const favorites = this.owner.settings.favoriteAnswerModels || [];
    this.modelSelect.empty();
    if (options.length) {
      for (const option of options) {
        const crossProvider = option.provider !== currentProvider;
        const isCurrent = option.provider === currentProvider && option.model === current;
        const isFavorite = favorites.some(
          (favorite) => favorite.provider === option.provider && favorite.model === option.model
        );
        let text = option.model;
        if (crossProvider) text = `${option.model} (${option.provider})`;
        else if (isCurrent && !isFavorite) text = `${option.model} (\uD604\uC7AC \uC124\uC815)`;
        this.modelSelect.createEl("option", {
          text,
          value: `${option.provider}::${option.model}`
        });
      }
      this.modelSelect.value = `${currentProvider}::${current}`;
    } else {
      this.modelSelect.createEl("option", {
        text: "\u2014 \uBAA8\uB378\uC744 \uC120\uD0DD\uD558\uC138\uC694 \u2014",
        value: ""
      });
      this.modelSelect.value = "";
    }
    this.modelSelect.title = "\uB2F5\uBCC0 \uBAA8\uB378 \u2014 \uC124\uC815\uC5D0\uC11C \u2605\uB85C \uC9C0\uC815\uD55C \uC990\uACA8\uCC3E\uAE30\uC785\uB2C8\uB2E4. (\uD604\uC7AC \uC124\uC815)\uC740 \uC990\uACA8\uCC3E\uAE30\uAC00 \uC544\uB2CC \uC9C0\uAE08 \uC120\uD0DD\uB41C \uBAA8\uB378\uC785\uB2C8\uB2E4.";
    if (this.effortSelect) {
      const effortOptions = this.owner.getAnswerReasoningEffortOptions();
      const currentEffort = this.owner.settings.answerReasoningEffort;
      this.effortSelect.empty();
      for (const level of effortOptions) {
        this.effortSelect.createEl("option", {
          text: level === "auto" ? "\uC790\uB3D9" : level,
          value: level
        });
      }
      this.effortSelect.value = effortOptions.includes(currentEffort) ? currentEffort : "auto";
      this.effortSelect.title = "\uCD94\uB860 \uAC15\uB3C4 \u2014 \uBAA8\uB378\uBCC4 \uC9C0\uC6D0 \uBC94\uC704\uC5D0 \uB9DE\uCDB0 \uD45C\uC2DC\uB429\uB2C8\uB2E4. none\uC740 \uC989\uB2F5, high/max\uB294 \uAE4A\uC740 \uCD94\uB860.";
    }
    if (this.providerEl) {
      this.providerEl.setText(
        this.owner.settings.answerModel ? `${this.owner.settings.answerProvider} \xB7 ${this.owner.settings.answerModel}` : "\uBAA8\uB378 \uBBF8\uC120\uD0DD"
      );
    }
  }
  autoGrowInput() {
    const el = this.inputEl;
    if (!el) return;
    el.style.height = "auto";
    const next = Math.min(el.scrollHeight + 2, INPUT_MAX_HEIGHT);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > INPUT_MAX_HEIGHT ? "auto" : "hidden";
  }
  /** Stateful answer transport over the loopback protocol. `answer_start`
   *  may hit MODEL_LOADING on a lazy sidecar — retry once after ensuring the
   *  model actually started (same behavior as the legacy one-shot path). */
  buildTransport() {
    const timeoutMs = this.owner.settings.answerTimeoutSeconds * 1e3 * 12 + ANSWER_TRANSPORT_MARGIN_MS;
    const startOnce = async (params) => this.owner.backend.call(
      "answer_start",
      params,
      timeoutMs
    );
    return {
      start: async (params) => {
        await this.owner.ensureSearchStarted();
        try {
          return await startOnce({ ...params });
        } catch (error) {
          if (error instanceof BackendCallError && error.code === "MODEL_LOADING") {
            await this.owner.ensureSearchStarted();
            return await startOnce({ ...params });
          }
          throw error;
        }
      },
      continue: (runId, decisions) => this.owner.backend.call(
        "answer_continue",
        { run_id: runId, decisions },
        timeoutMs
      ),
      cancel: (runId) => this.owner.backend.call("answer_cancel", { run_id: runId }, 5e3),
      status: (runId) => this.owner.backend.call(
        "answer_status",
        { run_id: runId },
        5e3
      )
    };
  }
  renderAnswerState(state) {
    if (state.kind === "idle") {
      this.statusEl?.setText("");
      return;
    }
    if (state.kind === "retrieving") {
      this.setPending("\uBCFC\uD2B8 \uADFC\uAC70\uB97C \uCC3E\uB294 \uC911\u2026");
      return;
    }
    if (state.kind === "answering") {
      this.setPending("\uB2F5\uBCC0\uC744 \uC791\uC131\uD558\uB294 \uC911\u2026");
      return;
    }
    if (state.kind === "tool-approval") {
      this.clearPending();
      this.renderApprovalCards(state.runId, state.calls);
      return;
    }
    if (state.kind === "tool-running") {
      this.clearPending();
      this.pendingEl = renderToolRunning(this.answerEl, state.calls, () => {
        this.clearPending();
        if (this.transcript.at(-1)?.role === "user") {
          this.transcript.pop();
        }
        void this.session.cancelActive();
        this.appendCancelledNotice();
      });
      this.scrollToBottom();
      return;
    }
    if (state.kind === "answer") {
      this.renderAnswer(state.result);
      return;
    }
    this.renderUnavailable(state);
  }
  disablePendingApprovalCards() {
    if (typeof this.answerEl?.querySelectorAll !== "function") return;
    for (const btn of Array.from(
      this.answerEl.querySelectorAll(".vault-tool-approval button")
    )) {
      btn.disabled = true;
    }
  }
  submitQuestion(rawQuery) {
    const query = rawQuery.trim();
    if (query.length < 2) return;
    this.lastQuery = query;
    this.clearPending();
    this.disablePendingApprovalCards();
    if (this.transcript.at(-1)?.role === "user") {
      this.transcript.pop();
    }
    this.appendUserMessage(query);
    this.transcript.push({ role: "user", content: query });
    this.pendingEl = null;
    this.session.submit(query);
  }
  renderApprovalCards(runId, calls) {
    const budgetCalls = calls.filter((call) => isTurnBudgetCall(call));
    const toolCalls = calls.filter((call) => !isTurnBudgetCall(call));
    const block = this.answerEl.createDiv({
      cls: "vault-ai-search-assistant"
    });
    const handleCancel = () => {
      if (this.session.activeRun !== runId) return;
      this.clearPending();
      if (this.transcript.at(-1)?.role === "user") {
        this.transcript.pop();
      }
      void this.session.cancelActive();
      this.appendCancelledNotice();
    };
    if (budgetCalls.length) {
      block.createDiv({
        cls: "vault-ai-search-thought",
        text: "\uC870\uC0AC \uD55C\uB3C4 \uB3C4\uB2EC"
      });
      for (const call of budgetCalls) {
        renderTurnBudgetCard(block, call, {
          onDecide: (decision) => {
            if (this.session.activeRun !== runId) return;
            this.session.decide([decision]);
          },
          onCancel: handleCancel
        });
      }
    }
    if (toolCalls.length) {
      block.createDiv({
        cls: "vault-ai-search-thought",
        text: toolCalls.length > 1 ? `\uB3C4\uAD6C \uC2E4\uD589 \uC2B9\uC778 \uB300\uAE30 (${toolCalls.length}\uAC74 \u2014 \uBAA8\uB450 \uC120\uD0DD \uD6C4 \uC2E4\uD589)` : "\uB3C4\uAD6C \uC2E4\uD589 \uC2B9\uC778 \uB300\uAE30"
      });
      const collected = /* @__PURE__ */ new Map();
      for (const call of toolCalls) {
        renderToolApprovalCard(block, call, {
          onDecide: (decision) => {
            if (this.session.activeRun !== runId) return;
            if (toolCalls.length === 1) {
              this.session.decide([decision]);
              return;
            }
            collected.set(decision.call_id, decision);
            if (collected.size === toolCalls.length) {
              this.session.decide(
                toolCalls.map((pending) => collected.get(pending.call_id))
              );
            }
          },
          onCancel: handleCancel
        });
      }
    }
    this.scrollToBottom();
  }
  appendCancelledNotice() {
    const block = this.answerEl.createDiv({
      cls: "vault-ai-search-assistant"
    });
    block.createDiv({ cls: "vault-ai-search-thought" }).setText("\uB3C4\uAD6C \uC2E4\uD589\uC774 \uCDE8\uC18C\uB418\uC5C8\uC2B5\uB2C8\uB2E4.");
    this.scrollToBottom();
  }
  appendUserMessage(text) {
    const bubble = this.answerEl.createDiv({ cls: "vault-ai-search-user" });
    bubble.setText(text);
    this.scrollToBottom();
  }
  setPending(text) {
    if (!this.pendingEl) {
      this.pendingEl = this.answerEl.createDiv({
        cls: "vault-ai-search-assistant"
      });
      this.pendingEl.createDiv({ cls: "vault-ai-search-thinking" });
    }
    const label = this.pendingEl.querySelector(
      ".vault-ai-search-thinking"
    );
    if (label) label.setText(text);
    this.scrollToBottom();
  }
  clearPending() {
    if (this.pendingEl) {
      this.pendingEl.remove();
      this.pendingEl = null;
    }
  }
  renderMessageEvidence(block, evidence) {
    const details = block.createEl("details", {
      cls: "vault-ai-search-evidence"
    });
    details.createEl("summary", {
      text: `\uADFC\uAC70 \uD3BC\uCE58\uAE30 (${evidence.length})`
    });
    const list = details.createDiv({ cls: "vault-ai-search-source-list" });
    const view = new SearchResultView(
      list,
      (location) => this.owner.openSearchResult(location, true)
    );
    view.render(evidence);
  }
  scrollToBottom() {
    this.answerEl.scrollTop = this.answerEl.scrollHeight;
  }
  renderUnavailable(state) {
    this.clearPending();
    if (this.transcript.at(-1)?.role === "user") {
      this.transcript.pop();
    }
    const block = this.answerEl.createDiv({
      cls: "vault-ai-search-assistant"
    });
    const meta = block.createDiv({ cls: "vault-ai-search-thought" });
    meta.setText("\uB2F5\uBCC0\uC744 \uC0AC\uC6A9\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4");
    meta.addClass("vault-search-error");
    const code = state.code || "";
    const message = code === "LLM_AUTH_FAILED" ? "API \uD0A4\uAC00 \uC720\uD6A8\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. \uC124\uC815\uC5D0\uC11C \uD504\uB85C\uBC14\uC774\uB354 API \uD0A4\uB97C \uB2E4\uC2DC \uD655\uC778\uD574 \uC8FC\uC138\uC694." : code === "LOCAL_BACKEND_UNAVAILABLE" || code === "LOCAL_BACKEND_TIMEOUT" || code.startsWith("LOCAL_BACKEND") ? "\uB85C\uCEEC \uAC80\uC0C9 \uC11C\uBE44\uC2A4\uC5D0 \uC5F0\uACB0\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." : code === "LLM_PROVIDER_UNAVAILABLE" ? "AI \uD504\uB85C\uBC14\uC774\uB354\uC5D0 \uC77C\uC2DC\uC801\uC73C\uB85C \uC5F0\uACB0\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." : code === "LLM_TIMEOUT" ? "AI \uD504\uB85C\uBC14\uC774\uB354 \uC751\uB2F5 \uC2DC\uAC04\uC774 \uCD08\uACFC\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." : code === "LLM_BAD_RESPONSE" ? "AI \uD504\uB85C\uBC14\uC774\uB354 \uC751\uB2F5\uC744 \uCC98\uB9AC\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." : code === "RUN_EXPIRED" || code === "RUN_NOT_FOUND" ? "\uC774\uC804 \uC2E4\uD589\uC774 \uB9CC\uB8CC\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC9C8\uBB38\uD574 \uC8FC\uC138\uC694." : state.message && !/read ECONNRESET/i.test(state.message) ? state.message : "\uC77C\uC2DC\uC801\uC778 \uC5F0\uACB0 \uC624\uB958\uAC00 \uBC1C\uC0DD\uD588\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694.";
    block.createDiv({ cls: "vault-ai-search-answer-body" }).setText(message);
    if (state.evidence?.length) {
      this.renderMessageEvidence(block, state.evidence);
    }
    const failedQuery = this.lastQuery;
    const retry = block.createEl("button", {
      text: "\uB2E4\uC2DC \uC2DC\uB3C4",
      attr: { type: "button" }
    });
    retry.addEventListener("click", () => this.submitQuestion(failedQuery));
    this.scrollToBottom();
  }
  renderAnswer(result) {
    this.statusEl?.removeClass("vault-search-error");
    this.clearPending();
    this.transcript.push({ role: "assistant", content: result.answer });
    this.lastCitations = mergeCitations(this.lastCitations, result.citations);
    if (result.toolActivity?.length) {
      this.lastToolActivity = [
        ...this.lastToolActivity,
        ...result.toolActivity
      ];
    }
    if (result.groundingKind) {
      this.lastGroundingKind = result.groundingKind;
    }
    const block = this.answerEl.createDiv({
      cls: "vault-ai-search-assistant"
    });
    const deep = result.diagnostics.deep ? ` \xB7 \uC870\uC0AC ${result.diagnostics.turns ?? 0}\uD134` : "";
    const meta = block.createDiv({ cls: "vault-ai-search-thought" });
    const groundingLabel = result.groundingKind === "tool" ? " \xB7 \uB3C4\uAD6C \uADFC\uAC70" : result.groundingKind === "mixed" ? " \xB7 \uBCFC\uD2B8+\uB3C4\uAD6C \uADFC\uAC70" : "";
    meta.setText(
      `${result.provider} \xB7 ${result.model}${result.grounded ? " \xB7 \uADFC\uAC70 \uC788\uC74C" : " \xB7 \uADFC\uAC70 \uBD80\uC871"}${groundingLabel}${deep}`
    );
    const body = block.createDiv({ cls: "vault-ai-search-answer-body" });
    const renderer = new AnswerRenderer(body, {
      openCitation: (location) => this.owner.openSearchResult(location, true)
    });
    const noteMarkdown = toNoteMarkdown(result.answer, result.citations);
    renderer.render(result.answer, result.citations, {
      onCopy: () => this.copyAnswer(noteMarkdown),
      onCreateNote: () => this.createAnswerNote(this.lastQuery || "AI \uAC80\uC0C9 \uB2F5\uBCC0", noteMarkdown),
      onInsertToActive: () => this.insertAnswerToActive(noteMarkdown)
    });
    if (result.toolActivity?.length) {
      renderToolActivity(block, result.toolActivity);
    }
    if (result.evidence.length) {
      this.renderMessageEvidence(block, result.evidence);
    }
    if (this.owner.settings.historyAutosave) {
      void this.saveCurrentSession().catch((error) => {
        new import_obsidian13.Notice(`\uD788\uC2A4\uD1A0\uB9AC \uC800\uC7A5 \uC2E4\uD328: ${String(error)}`, 8e3);
      });
    }
    this.scrollToBottom();
  }
  // -------------------------------------------------------------------------
  // History
  // -------------------------------------------------------------------------
  async toggleHistoryPopover() {
    if (this.historyPopover) {
      this.hideHistoryPopover();
      return;
    }
    this.historyPopover = this.contentEl.createDiv({
      cls: "vault-ai-search-history-popover"
    });
    await this.renderHistoryList();
  }
  hideHistoryPopover() {
    this.historyPopover?.remove();
    this.historyPopover = null;
  }
  async renderHistoryList() {
    const popover = this.historyPopover;
    if (!popover) return;
    popover.empty();
    const head = popover.createDiv({ cls: "vault-ai-search-history-head" });
    head.createEl("span", { text: "\uD788\uC2A4\uD1A0\uB9AC" });
    const saveNow = head.createEl("button", {
      text: "\uC9C0\uAE08 \uC800\uC7A5",
      cls: "vault-ai-search-history-save",
      attr: { type: "button" }
    });
    saveNow.addEventListener("click", () => {
      void (async () => {
        try {
          const saved = await this.saveCurrentSession(true);
          this.hideHistoryPopover();
          if (saved) new import_obsidian13.Notice("\uD788\uC2A4\uD1A0\uB9AC\uC5D0 \uC800\uC7A5\uD588\uC2B5\uB2C8\uB2E4.");
        } catch (error) {
          new import_obsidian13.Notice(`\uD788\uC2A4\uD1A0\uB9AC \uC800\uC7A5 \uC2E4\uD328: ${String(error)}`, 8e3);
        }
      })();
    });
    const metas = await listHistory(
      this.app.vault,
      this.owner.settings.historyFolder
    );
    if (metas.length === 0) {
      popover.createDiv({
        cls: "vault-ai-search-history-empty",
        text: "\uC800\uC7A5\uB41C \uD788\uC2A4\uD1A0\uB9AC\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4. \uB2F5\uBCC0\uC774 \uC644\uB8CC\uB418\uBA74 \uC790\uB3D9\uC73C\uB85C \uC800\uC7A5\uB429\uB2C8\uB2E4."
      });
      return;
    }
    for (const meta of metas) {
      const row = popover.createDiv({ cls: "vault-ai-search-history-item" });
      const info = row.createDiv({ cls: "vault-ai-search-history-info" });
      info.createDiv({
        cls: "vault-ai-search-history-title",
        text: meta.title
      });
      info.createDiv({
        cls: "vault-ai-search-history-meta",
        text: `${this.formatHistoryDate(meta.created)} \xB7 ${meta.model} \xB7 ${meta.messageCount}\uAC1C \uBA54\uC2DC\uC9C0`
      });
      row.addEventListener("click", () => {
        void this.loadSessionFromHistory(meta);
      });
      const del = row.createEl("button", {
        cls: "vault-ai-search-history-delete",
        attr: { type: "button", "aria-label": "\uC0AD\uC81C" }
      });
      del.setText("\u{1F5D1}");
      del.addEventListener("click", (event) => {
        event.stopPropagation();
        void this.deleteSessionFromHistory(meta);
      });
    }
  }
  formatHistoryDate(created) {
    const date = new Date(created);
    if (Number.isNaN(date.getTime())) return created;
    const pad = (n) => String(n).padStart(2, "0");
    const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
    const sameDay = date.toDateString() === (/* @__PURE__ */ new Date()).toDateString();
    return sameDay ? `\uC624\uB298 ${time}` : `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${time}`;
  }
  async loadSessionFromHistory(meta) {
    const session = await loadHistory(this.app.vault, meta.file);
    if (!session) {
      new import_obsidian13.Notice("\uD788\uC2A4\uD1A0\uB9AC\uB97C \uC77D\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.");
      return;
    }
    this.restoreSession(session);
  }
  restoreSession(session) {
    this.clearPending();
    this.answerEl.empty();
    this.pendingEl = null;
    const messages = session.messages.at(-1)?.role === "user" ? session.messages.slice(0, -1) : session.messages;
    this.transcript = messages.map((message) => ({ ...message }));
    this.sessionCreated = session.created;
    this.sessionTitle = session.title;
    this.lastCitations = session.citations;
    this.lastToolActivity = session.toolActivity ? [...session.toolActivity] : [];
    this.lastGroundingKind = session.groundingKind;
    for (const message of messages) {
      if (message.role === "user") {
        this.appendUserMessage(message.content);
      } else {
        const block = this.answerEl.createDiv({
          cls: "vault-ai-search-assistant"
        });
        const meta = block.createDiv({ cls: "vault-ai-search-thought" });
        meta.setText(`${session.provider} \xB7 ${session.model} \xB7 \uD788\uC2A4\uD1A0\uB9AC`);
        const body = block.createDiv({ cls: "vault-ai-search-answer-body" });
        const renderer = new AnswerRenderer(body, {
          openCitation: (location) => this.owner.openSearchResult(location, true)
        });
        const noteMarkdown = toNoteMarkdown(message.content, session.citations);
        renderer.render(message.content, session.citations, {
          onCopy: () => this.copyAnswer(noteMarkdown),
          onCreateNote: () => this.createAnswerNote(
            session.title || "AI \uAC80\uC0C9 \uB2F5\uBCC0",
            noteMarkdown
          ),
          onInsertToActive: () => this.insertAnswerToActive(noteMarkdown)
        });
      }
    }
    this.session.restore(messages);
    this.lastQuery = "";
    this.hideHistoryPopover();
    this.scrollToBottom();
  }
  async deleteSessionFromHistory(meta) {
    await deleteHistory(this.app.vault, meta.file);
    await this.renderHistoryList();
  }
  /** Snapshot the current panel conversation and write it to the history
   *  folder. `manual` shows a notice when there is nothing to save yet.
   *  Returns whether a note was actually written. */
  async saveCurrentSession(manual = false) {
    const messages = this.transcript.at(-1)?.role === "user" ? this.transcript.slice(0, -1) : this.transcript;
    if (messages.length === 0) {
      if (manual) new import_obsidian13.Notice("\uC800\uC7A5\uD560 \uB300\uD654\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.");
      return false;
    }
    if (!this.sessionCreated) {
      this.sessionCreated = (/* @__PURE__ */ new Date()).toISOString();
    }
    if (!this.sessionTitle) {
      const first = messages.find((message) => message.role === "user");
      this.sessionTitle = first ? historyTitle(first.content) : "\uB300\uD654";
    }
    const settings = this.owner.settings;
    const session = {
      title: this.sessionTitle,
      created: this.sessionCreated,
      provider: settings.answerProvider,
      model: settings.answerModel,
      reasoningEffort: settings.answerReasoningEffort,
      messages,
      citations: this.lastCitations ?? [],
      toolActivity: this.lastToolActivity.length ? this.lastToolActivity : void 0,
      groundingKind: this.lastGroundingKind
    };
    await saveHistory(
      this.app.vault,
      settings.historyFolder,
      session,
      settings.historyMaxEntries
    );
    return true;
  }
  /** Dev/diagnostic: render a fixed sample answer (mixed numbered list with
   *  nested bullets and citations) so the panel's list rendering can be
   *  checked deterministically without the model. Command:
   *  "AI Vault Search: 목록 렌더링 샘플 미리보기". */
  renderSample() {
    this.session.clear();
    this.clearPending();
    this.answerEl.empty();
    this.pendingEl = null;
    this.transcript = [];
    this.sessionCreated = "";
    this.sessionTitle = "";
    this.lastCitations = null;
    this.lastToolActivity = [];
    this.lastGroundingKind = void 0;
    this.lastQuery = "";
    const block = this.answerEl.createDiv({
      cls: "vault-ai-search-assistant"
    });
    const meta = block.createDiv({ cls: "vault-ai-search-thought" });
    meta.setText("\uB80C\uB354\uB9C1 \uC0D8\uD50C \xB7 \uACE0\uC815 \uD14D\uC2A4\uD2B8 (\uBAA8\uB378 \uBBF8\uC0AC\uC6A9)");
    const body = block.createDiv({ cls: "vault-ai-search-answer-body" });
    const renderer = new AnswerRenderer(body, {
      openCitation: (location) => this.owner.openSearchResult(location, true)
    });
    const sampleMarkdown = toNoteMarkdown(SAMPLE_ANSWER, SAMPLE_CITATIONS);
    renderer.render(SAMPLE_ANSWER, SAMPLE_CITATIONS, {
      onCopy: () => this.copyAnswer(sampleMarkdown),
      onCreateNote: () => this.createAnswerNote("AI \uAC80\uC0C9 \uC0D8\uD50C", sampleMarkdown),
      onInsertToActive: () => this.insertAnswerToActive(sampleMarkdown)
    });
    this.scrollToBottom();
  }
  renderBackendStatus(status) {
    if (status.state === "error") {
      this.statusEl.setText(
        status.error || "\uAC80\uC0C9 \uC11C\uBE44\uC2A4\uB97C \uC0AC\uC6A9\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4."
      );
      this.statusEl.addClass("vault-search-error");
    } else if (status.state === "idle") {
      this.statusEl.setText("\uBAA8\uB378 \uB300\uAE30 \uC911 \xB7 \uC9C8\uBB38 \uC2DC \uBAA8\uB378\uC744 \uB85C\uB4DC\uD569\uB2C8\uB2E4.");
    } else if (status.state === "starting" || status.state === "loading_model") {
      this.statusEl.setText("\uAC80\uC0C9 \uBAA8\uB378\uC744 \uB85C\uB4DC\uD558\uACE0 \uC788\uC2B5\uB2C8\uB2E4\u2026");
    }
  }
  copyAnswer(text) {
    return copyMarkdownToClipboard(
      text,
      (ok) => new import_obsidian13.Notice(ok ? "\uB2F5\uBCC0\uC744 \uBCF5\uC0AC\uD588\uC2B5\uB2C8\uB2E4." : "\uB2F5\uBCC0 \uBCF5\uC0AC\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.")
    );
  }
  async createAnswerNote(title, markdown) {
    const file = await createNoteFromMarkdown(this.app, {
      title,
      content: markdown
    });
    return Boolean(file);
  }
  insertAnswerToActive(markdown) {
    return insertMarkdownToActiveNote(this.app, markdown);
  }
};

// src/main.ts
var PROVIDER_IDS = Object.keys(LLM_PROVIDER_DEFAULTS);
function normalizeFavoriteModels(raw, fallbackProvider) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const entry of raw) {
    let provider = fallbackProvider;
    let model = "";
    if (typeof entry === "string") {
      model = entry.trim();
    } else if (entry && typeof entry === "object") {
      const value = entry;
      model = typeof value.model === "string" ? value.model.trim() : "";
      if (PROVIDER_IDS.includes(value.provider)) {
        provider = value.provider;
      }
    }
    if (!model) continue;
    model = migrateModelId(model, provider);
    const key = `${provider}::${model}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push({ provider, model });
    }
  }
  return out;
}
var VaultSearchPlugin = class extends import_obsidian14.Plugin {
  draftSettings;
  backend;
  queue;
  settingTab;
  startupPrepared = false;
  startupInProgress = false;
  startupConfigSanitized = false;
  searchModal = null;
  aiSearchViews = /* @__PURE__ */ new Set();
  /** Unified FIFO serialization boundary for debounced settings applies, manual applies, and transactions. */
  settingsQueue = Promise.resolve();
  /** Debounce handle for auto-applying settings-tab edits. */
  draftApplyTimer = null;
  /** Backing state of the stable draft proxy (identity never changes, so
   *  controls bound to the proxy keep working after an auto-apply). */
  draftTarget;
  /** Set when a draft edit lands while an apply is in flight — a follow-up
   *  apply is then scheduled so the edit is never dropped. */
  draftDirty = false;
  providerModels = {};
  runtimeSummary = "\uB7F0\uD0C0\uC784: \uD655\uC778 \uC804";
  runtimeWarning = null;
  /** Install state of the plugin-side Python backend folder, shown in the
   *  settings tab. Refreshed on load and after (re)provisioning. */
  backendInstall = {
    installed: false,
    version: null,
    expected: ""
  };
  /** Installed state of the agent integration (AGENTS.md block + wrapper + skill). */
  agentIntegration = null;
  _unloaded = false;
  _agentIntegrationTask = null;
  async onload() {
    registerLightningIcon();
    await this.loadSettings();
    const adapter = this.app.vault.adapter;
    if (!(adapter instanceof import_obsidian14.FileSystemAdapter)) {
      new import_obsidian14.Notice(
        "Vault Search Service\uB294 \uB370\uC2A4\uD06C\uD1B1 \uD30C\uC77C\uC2DC\uC2A4\uD15C \uBCFC\uD2B8\uB9CC \uC9C0\uC6D0\uD569\uB2C8\uB2E4."
      );
      return;
    }
    const vaultPath = adapter.getBasePath();
    const pluginDir = path4.join(
      vaultPath,
      this.app.vault.configDir,
      "plugins",
      this.manifest.id
    );
    this.backend = new BackendManager(
      vaultPath,
      pluginDir,
      () => this.settings,
      (status) => this.handleStatus(status),
      this.manifest.version,
      () => providerEnvironment(this.app),
      (options) => buildMcpSecretPayload(
        this.app,
        this.settings.mcpServers || [],
        options
      )
    );
    try {
      await this.backend.persistServiceConfig();
      this.startupConfigSanitized = true;
    } catch {
      this.startupConfigSanitized = false;
      console.warn(
        "[vault-search] Failed to write sanitized service-config during startup (SERVICE_CONFIG_WRITE_FAILED)"
      );
      new import_obsidian14.Notice(
        "Vault Search \uCD08\uAE30\uD654 \uC2E4\uD328: SERVICE_CONFIG_WRITE_FAILED",
        1e4
      );
    }
    const machinePython = await this.backend.readMachinePython();
    if (machinePython) this.settings.pythonExecutable = machinePython;
    else await this.backend.writeMachinePython(this.settings.pythonExecutable);
    await this.refreshBackendInstall();
    this.initDraft(this.settings);
    this.queue = new VaultEventQueue(
      () => this.settings.syncDebounceMs,
      async (changed, deleted) => {
        if (!this.settings.autoSync) return true;
        if (!this.isReady()) return false;
        await this.backend.call("sync_paths", { changed, deleted }, 12e4);
        return true;
      }
    );
    this.registerEvent(
      this.app.vault.on("create", (file) => {
        if (file instanceof import_obsidian14.TFile) this.queue.markChanged(file.path);
      })
    );
    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (file instanceof import_obsidian14.TFile) this.queue.markChanged(file.path);
      })
    );
    this.registerEvent(
      this.app.vault.on("delete", (file) => {
        if (file instanceof import_obsidian14.TFile) this.queue.markDeleted(file.path);
      })
    );
    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => {
        if (file instanceof import_obsidian14.TFile) {
          this.queue.markDeleted(oldPath);
          this.queue.markChanged(file.path);
        }
      })
    );
    this.settingTab = new VaultSearchSettingTab(this);
    this.addSettingTab(this.settingTab);
    this.registerView(
      VIEW_TYPE_VAULT_AI_SEARCH,
      (leaf) => new VaultSearchItemView(leaf, this)
    );
    const ribbonIcon = this.addRibbonIcon(
      ICON_LIGHTNING,
      "Open AI Vault Search",
      () => {
        void this.openAiSearchPanel();
      }
    );
    void ribbonIcon;
    this.registerCommands();
    this._agentIntegrationTask = this.refreshAgentIntegration().catch((e) => {
      console.warn("[vault-search] refreshAgentIntegration failed", e);
    });
    this.app.workspace.onLayoutReady(() => {
      if (!this.startupConfigSanitized) {
        return;
      }
      if (this.settings.loadPolicy === "vault-open") {
        void this.startBackend().catch(
          (error) => new import_obsidian14.Notice(
            `Vault Search \uC2DC\uC791 \uC2E4\uD328: ${this.errorMessage(error)}`,
            1e4
          )
        );
      } else if (this.settings.loadPolicy === "first-search") {
        void this.startLazyBackend().catch(
          (error) => new import_obsidian14.Notice(
            `Vault Search \uB300\uAE30 \uC11C\uBE44\uC2A4 \uC2DC\uC791 \uC2E4\uD328: ${this.errorMessage(error)}`,
            1e4
          )
        );
      }
    });
  }
  onunload() {
    this._unloaded = true;
    if (this.draftApplyTimer !== null) clearTimeout(this.draftApplyTimer);
    this.queue?.dispose();
    this.clearRecoveryTimers();
    if (this.backend) void this.backend.stop(true);
  }
  clearRecoveryTimers() {
  }
  async loadSettings() {
    const loaded = await this.loadData();
    this.settings = { ...DEFAULT_SETTINGS, ...loaded || {} };
    this.settings.includeGlobs = loaded?.includeGlobs || [
      ...DEFAULT_SETTINGS.includeGlobs
    ];
    this.settings.excludeGlobs = loaded?.excludeGlobs || [
      ...DEFAULT_SETTINGS.excludeGlobs
    ];
    if (!(this.settings.answerProvider in LLM_PROVIDER_DEFAULTS))
      this.settings.answerProvider = DEFAULT_SETTINGS.answerProvider;
    const rawFavorites = loaded?.favoriteAnswerModels;
    this.settings.favoriteAnswerModels = Array.isArray(rawFavorites) ? normalizeFavoriteModels(rawFavorites, this.settings.answerProvider) : [];
    const fetched = this.settings.fetchedProviderModels || {};
    for (const provider of Object.keys(fetched)) {
      const models = fetched[provider];
      if (Array.isArray(models)) {
        this.providerModels[provider] = models.filter(
          (model) => typeof model === "string"
        );
      }
    }
    this.settings.answerModel = migrateModelId(
      String(this.settings.answerModel || DEFAULT_SETTINGS.answerModel),
      this.settings.answerProvider
    );
    if (!["auto", "none", "low", "medium", "high", "xhigh", "max"].includes(
      this.settings.answerReasoningEffort
    )) {
      this.settings.answerReasoningEffort = "auto";
    }
    this.settings.answerMaxContextChars = Math.max(
      8e3,
      Math.min(
        32e3,
        Number(this.settings.answerMaxContextChars) || DEFAULT_SETTINGS.answerMaxContextChars
      )
    );
    this.settings.answerMaxOutputTokens = Math.max(
      128,
      Math.min(
        8e3,
        Number(this.settings.answerMaxOutputTokens) || DEFAULT_SETTINGS.answerMaxOutputTokens
      )
    );
    this.settings.answerTimeoutSeconds = Math.max(
      5,
      Math.min(
        120,
        Number(this.settings.answerTimeoutSeconds) || DEFAULT_SETTINGS.answerTimeoutSeconds
      )
    );
    this.settings.answerDeepMaxTurns = Math.max(
      1,
      Math.min(
        30,
        Number(this.settings.answerDeepMaxTurns) || DEFAULT_SETTINGS.answerDeepMaxTurns
      )
    );
    this.settings.answerDeepMaxToolCallsPerTurn = Math.max(
      1,
      Math.min(
        16,
        Number(this.settings.answerDeepMaxToolCallsPerTurn) || DEFAULT_SETTINGS.answerDeepMaxToolCallsPerTurn
      )
    );
    const mcpMigration = migrateMcpHttpUrls(this.app, this.settings);
    const failedIds = new Set(mcpMigration.failedServers.map((s) => s.id));
    if (mcpMigration.failedServers.length > 0) {
      new import_obsidian14.Notice(
        `\uC77C\uBD80 \uC6D0\uACA9 MCP \uC11C\uBC84(${mcpMigration.failedServers.length}\uAC1C)\uC758 URL \uBCF4\uC548 \uC800\uC7A5\uC18C \uC774\uC804\uC5D0 \uC2E4\uD328\uD558\uC5EC \uD574\uB2F9 \uC11C\uBC84\uAC00 \uBE44\uD65C\uC131\uD654\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uC124\uC815\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.`,
        8e3
      );
    }
    if (mcpMigration.migratedCount > 0) {
      new import_obsidian14.Notice(
        "\uC6D0\uACA9 MCP \uC11C\uBC84 URL\uC774 \uBCF4\uC548 \uC800\uC7A5\uC18C\uB85C \uC548\uC804\uD558\uAC8C \uC774\uC804\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uBCF4\uC548\uC744 \uC704\uD574 \uC6D0\uACA9 \uC11C\uBE44\uC2A4\uC758 \uD1A0\uD070\uC744 \uC7AC\uBC1C\uAE09(\uD68C\uC804)\uD558\uB294 \uAC83\uC744 \uAD8C\uC7A5\uD569\uB2C8\uB2E4.",
        8e3
      );
    }
    const migrated = migrateSettings(this.settings) || mcpMigration.changed;
    if (loaded?.loadPolicy === void 0) {
      this.settings.loadPolicy = defaultLoadPolicy(this.settings.engine);
    }
    this.normalizeAgentSettings(failedIds);
    this.initDraft(this.settings);
    if (migrated || loaded?.loadPolicy === void 0) {
      await this.saveSettings();
    }
  }
  /** Refresh the settings-tab backend install state (installed / version
   *  match). Called on load and after backend (re)provisioning. */
  async refreshBackendInstall() {
    this.backendInstall = {
      installed: false,
      version: null,
      expected: this.manifest.version
    };
    const version = await this.backend.backendVersion();
    if (version !== null) {
      this.backendInstall = {
        installed: true,
        version,
        expected: this.manifest.version
      };
    }
  }
  async saveSettings() {
    const { pythonExecutable, ...portable } = this.settings;
    await this.saveData(portable);
    if (this.backend) {
      await this.backend.writeMachinePython(pythonExecutable);
      await this.backend.persistServiceConfig();
    }
  }
  getProviderApiKey(provider) {
    return getProviderSecret(this.app, provider);
  }
  async saveProviderApiKey(provider, value) {
    return this.enqueueSettingsLock(
      () => this.saveProviderApiKeyUnlocked(provider, value)
    );
  }
  async saveProviderApiKeyUnlocked(provider, value) {
    if (!hasSecretStorage(this.app)) {
      throw new Error(
        "Obsidian 1.11.4 \uC774\uC0C1\uC5D0\uC11C\uB9CC API \uD0A4\uB97C \uBCF4\uC548 \uC800\uC7A5\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4."
      );
    }
    const secret = value.trim();
    if (!secret) {
      setProviderSecret(this.app, provider, "");
      if (this.backend.status.state !== "stopped") {
        await this.backend.sendLlmSecrets().catch(() => void 0);
        await this.backend.restart();
      }
      return;
    }
    const probe = await validateProviderApiKey(provider, secret);
    if (probe.status === "invalid") {
      throw new Error(
        `${LLM_PROVIDER_DEFAULTS[provider].name}\uAC00 \uC774 API \uD0A4\uB97C \uAC70\uBD80\uD588\uC2B5\uB2C8\uB2E4. \uD0A4\uB97C \uB2E4\uC2DC \uBCF5\uC0AC\uD558\uAC70\uB098 provider \uCF58\uC194\uC5D0\uC11C \uAD6C\uB3C5/\uD0A4 \uC0C1\uD0DC\uB97C \uD655\uC778\uD574 \uC8FC\uC138\uC694.`
      );
    }
    setProviderSecret(this.app, provider, secret);
    if (this.backend.status.state !== "stopped") {
      await this.backend.sendLlmSecrets().catch(() => void 0);
      await this.backend.restart();
    }
  }
  async fetchProviderModels(provider) {
    const apiKey = getProviderSecret(this.app, provider);
    if (!apiKey) throw new Error("\uBA3C\uC800 \uC774 provider\uC758 API \uD0A4\uB97C \uC800\uC7A5\uD574 \uC8FC\uC138\uC694.");
    const headers = {
      Authorization: `Bearer ${apiKey}`,
      "User-Agent": LLM_CLIENT_USER_AGENT
    };
    if (provider === "command-code") {
      headers["CommandCode-Session-Id"] = createSessionId();
    }
    const response = await (0, import_obsidian14.requestUrl)({
      url: LLM_MODEL_ENDPOINTS[provider],
      method: "GET",
      headers
    });
    const data = response.json?.data;
    if (!Array.isArray(data))
      throw new Error("provider\uAC00 \uBAA8\uB378 \uBAA9\uB85D\uC744 \uBC18\uD658\uD558\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4.");
    return normalizeProviderModels(provider, data);
  }
  getProviderModels(provider) {
    return this.providerModels[provider] || [];
  }
  /** Cache of fetched model lists per provider (shared by settings + view).
   *  Persists to data.json so restarts keep the list and its stars. */
  async setProviderModels(provider, models) {
    return this.enqueueSettingsLock(
      () => this.setProviderModelsUnlocked(provider, models)
    );
  }
  async setProviderModelsUnlocked(provider, models) {
    const previousMemory = this.providerModels[provider];
    const previousSettings = this.settings.fetchedProviderModels;
    const previousDraft = this.draftSettings.fetchedProviderModels;
    this.providerModels[provider] = models;
    this.settings.fetchedProviderModels = {
      ...this.settings.fetchedProviderModels,
      [provider]: models
    };
    this.draftSettings.fetchedProviderModels = {
      ...this.draftSettings.fetchedProviderModels,
      [provider]: models
    };
    try {
      await this.saveSettings();
    } catch (err) {
      if (previousMemory === void 0) {
        delete this.providerModels[provider];
      } else {
        this.providerModels[provider] = previousMemory;
      }
      this.settings.fetchedProviderModels = previousSettings;
      this.draftSettings.fetchedProviderModels = previousDraft;
      throw err;
    }
    for (const view of this.aiSearchViews) view.refreshModelSelector();
  }
  /** Models the AI search footer offers: the chosen model (if any) plus
   *  favorites from ALL providers that have an API key configured — models of
   *  a provider without a key are never offered, and nothing is presumed:
   *  with no choice and no favorites the selector stays empty. Selecting a
   *  cross-provider favorite also switches the provider. */
  getAnswerModelOptions() {
    const favorites = (this.settings.favoriteAnswerModels || []).filter(
      (favorite) => favorite?.model && this.hasProviderKey(favorite.provider)
    );
    const currentProvider = this.settings.answerProvider;
    const options = [];
    const seen = /* @__PURE__ */ new Set();
    const push = (provider, model) => {
      const key = `${provider}::${model}`;
      if (!seen.has(key)) {
        seen.add(key);
        options.push({ provider, model });
      }
    };
    if (this.settings.answerModel) {
      push(currentProvider, this.settings.answerModel);
    }
    for (const favorite of favorites) {
      push(favorite.provider, favorite.model);
    }
    if (favorites.length) return options;
    if (options.length) return options;
    if (this.hasProviderKey(currentProvider)) {
      for (const model of this.providerModels[currentProvider] || []) {
        push(currentProvider, model);
      }
    }
    return options;
  }
  hasProviderKey(provider) {
    return Boolean(getProviderSecret(this.app, provider));
  }
  /** Change the answer provider/model (hot — no restart; the backend picks
   *  it up on the next answer request). Persists immediately so a plugin
   *  update/reload never loses the choice. */
  async setAnswerModel(provider, model, options) {
    return this.enqueueSettingsLock(
      () => this.setAnswerModelUnlocked(provider, model, options)
    );
  }
  async setAnswerModelUnlocked(provider, model, options) {
    const value = model.trim();
    const previous = this.settings.answerModel;
    const previousProvider = this.settings.answerProvider;
    const previousReasoning = this.settings.answerReasoningEffort;
    const previousDraftModel = this.draftSettings.answerModel;
    const previousDraftProvider = this.draftSettings.answerProvider;
    const previousDraftReasoning = this.draftSettings.answerReasoningEffort;
    if (!value || value === previous && provider === previousProvider) return;
    this.settings.answerProvider = provider;
    this.settings.answerModel = value;
    const effort = this.settings.answerReasoningEffort;
    if (effort !== "auto" && !reasoningEffortLevels(provider, value).includes(effort)) {
      this.settings.answerReasoningEffort = "auto";
      this.draftSettings.answerReasoningEffort = "auto";
    }
    this.draftSettings.answerProvider = provider;
    this.draftSettings.answerModel = value;
    try {
      await this.saveSettings();
    } catch (err) {
      this.settings.answerProvider = previousProvider;
      this.settings.answerModel = previous;
      this.settings.answerReasoningEffort = previousReasoning;
      this.draftSettings.answerProvider = previousDraftProvider;
      this.draftSettings.answerModel = previousDraftModel;
      this.draftSettings.answerReasoningEffort = previousDraftReasoning;
      throw err;
    }
    if (this.backend.status.state !== "stopped") {
      await this.backend.call("apply_search_config", hotConfig(this.settings), 3e4).catch(() => void 0);
    }
    for (const view of this.aiSearchViews) view.refreshModelSelector();
    if (options?.notify ?? true) {
      new import_obsidian14.Notice(
        provider === previousProvider ? `\uB2F5\uBCC0 \uBAA8\uB378\uC744 ${value}(\uC73C)\uB85C \uBCC0\uACBD\uD588\uC2B5\uB2C8\uB2E4.` : `\uB2F5\uBCC0 provider\uB97C ${provider}\uB85C \uC804\uD658\uD558\uACE0 \uBAA8\uB378\uC744 ${value}(\uC73C)\uB85C \uBCC0\uACBD\uD588\uC2B5\uB2C8\uB2E4.`
      );
    }
  }
  /** Reasoning levels the current answer model supports (with auto). */
  getAnswerReasoningEffortOptions() {
    return [
      "auto",
      ...reasoningEffortLevels(
        this.settings.answerProvider,
        this.settings.answerModel
      )
    ];
  }
  /** Change the reasoning effort from the panel composer (hot, persists). */
  async setAnswerReasoningEffort(effort) {
    return this.enqueueSettingsLock(
      () => this.setAnswerReasoningEffortUnlocked(effort)
    );
  }
  async setAnswerReasoningEffortUnlocked(effort) {
    const value = effort.trim();
    const valid = [
      "auto",
      "none",
      "low",
      "medium",
      "high",
      "xhigh",
      "max"
    ].includes(value);
    if (!valid || value === this.settings.answerReasoningEffort) return;
    const previousSettings = this.settings.answerReasoningEffort;
    const previousDraft = this.draftSettings.answerReasoningEffort;
    this.settings.answerReasoningEffort = value;
    this.draftSettings.answerReasoningEffort = this.settings.answerReasoningEffort;
    try {
      await this.saveSettings();
    } catch (err) {
      this.settings.answerReasoningEffort = previousSettings;
      this.draftSettings.answerReasoningEffort = previousDraft;
      throw err;
    }
    if (this.backend.status.state !== "stopped") {
      await this.backend.call("apply_search_config", hotConfig(this.settings), 3e4).catch(() => void 0);
    }
    for (const view of this.aiSearchViews) view.refreshModelSelector();
  }
  /** Star/unstar a model from the settings list. Persists immediately (hot)
   *  so favorites survive plugin updates; cross-provider favorites are all
   *  offered in the AI search footer selector. */
  async toggleFavoriteModel(provider, model, desiredFavorite) {
    return this.enqueueSettingsLock(
      () => this.toggleFavoriteModelUnlocked(provider, model, desiredFavorite)
    );
  }
  async setFavoriteModel(provider, model, desiredFavorite) {
    return this.enqueueSettingsLock(
      () => this.toggleFavoriteModelUnlocked(provider, model, desiredFavorite)
    );
  }
  async toggleFavoriteModelUnlocked(provider, model, desiredFavorite) {
    const currentFavorites = this.settings.favoriteAnswerModels || [];
    const isFavorite = currentFavorites.some(
      (favorite) => favorite.provider === provider && favorite.model === model
    );
    const targetFavorite = desiredFavorite === void 0 ? !isFavorite : desiredFavorite;
    if (isFavorite === targetFavorite) {
      if (this.draftSettings.favoriteAnswerModels) {
        const draftHasIt = (this.draftSettings.favoriteAnswerModels || []).some(
          (f) => f.provider === provider && f.model === model
        );
        if (draftHasIt !== targetFavorite) {
          this.draftSettings.favoriteAnswerModels = currentFavorites.map(
            (f) => ({ ...f })
          );
        }
      }
      return;
    }
    const previousSettings = this.settings.favoriteAnswerModels;
    const previousDraft = this.draftSettings.favoriteAnswerModels;
    const favorites = currentFavorites.map((favorite) => ({ ...favorite }));
    const index = favorites.findIndex(
      (favorite) => favorite.provider === provider && favorite.model === model
    );
    if (targetFavorite) {
      if (index < 0) favorites.push({ provider, model });
    } else if (index >= 0) favorites.splice(index, 1);
    this.settings.favoriteAnswerModels = favorites;
    this.draftSettings.favoriteAnswerModels = favorites.map((favorite) => ({
      ...favorite
    }));
    try {
      await this.saveSettings();
    } catch (err) {
      this.settings.favoriteAnswerModels = previousSettings;
      this.draftSettings.favoriteAnswerModels = previousDraft;
      throw err;
    }
    if (this.backend.status.state !== "stopped") {
      await this.backend.call("apply_search_config", hotConfig(this.settings), 3e4).catch(() => void 0);
    }
    for (const view of this.aiSearchViews) view.refreshModelSelector();
  }
  /** Create the single stable draft proxy the settings tab edits. Any later
   *  change schedules a debounced auto-apply — the settings tab has no save
   *  button; edits persist on their own (~0.7 s after the last keystroke). */
  initDraft(settings) {
    this.draftTarget = cloneSettings(settings);
    this.draftSettings = new Proxy(this.draftTarget, {
      set: (target, property, value) => {
        const applied = Reflect.set(target, property, value);
        if (applied) {
          this.draftDirty = true;
          this.scheduleDraftApply();
        }
        return applied;
      }
    });
  }
  /** Mutate the draft backing state in-place to the given settings and cancel
   *  any pending debounced auto-apply timer. Proxy identity remains unchanged. */
  restoreDraftInPlace(settings) {
    this.cancelPendingDraftApply();
    this.syncDraftTo(settings);
  }
  /** Mutate the draft MCP servers slice in-place to the given server list. */
  restoreMcpServersInPlace(servers) {
    this.draftTarget.mcpServers = cloneMcpServers(servers);
  }
  /** Cancel any scheduled auto-apply timer so stale keystrokes are not applied early. */
  cancelPendingDraftApply() {
    if (this.draftApplyTimer !== null) {
      clearTimeout(this.draftApplyTimer);
      this.draftApplyTimer = null;
    }
  }
  async enqueueSettingsLock(action) {
    const prevQueue = this.settingsQueue;
    let releaseLock;
    this.settingsQueue = new Promise((resolve4) => {
      releaseLock = resolve4;
    });
    await prevQueue.catch(() => void 0);
    try {
      return await action();
    } finally {
      releaseLock();
    }
  }
  /** Serialize transactional updates against concurrent settings auto-applies. */
  async withTransactionLock(action) {
    this.cancelPendingDraftApply();
    return this.enqueueSettingsLock(async () => {
      this.cancelPendingDraftApply();
      try {
        return await action();
      } finally {
        if (this.draftDirty) {
          this.scheduleDraftApply();
        }
      }
    });
  }
  /** Replace the draft's contents with the given settings WITHOUT scheduling
   *  an auto-apply (used after a successful apply). The proxy identity stays
   *  the same, so settings controls bound to it keep receiving edits. */
  syncDraftTo(settings) {
    for (const key of Object.keys(this.draftTarget)) {
      if (!(key in settings)) {
        delete this.draftTarget[key];
      }
    }
    Object.assign(this.draftTarget, cloneSettings(settings));
  }
  /** Debounced auto-apply for draft edits (batches text-field keystrokes). */
  scheduleDraftApply() {
    if (this.draftApplyTimer !== null) clearTimeout(this.draftApplyTimer);
    this.draftApplyTimer = window.setTimeout(() => {
      this.draftApplyTimer = null;
      void this.applyDraftSettings().catch((error) => {
        new import_obsidian14.Notice(`\uC124\uC815 \uC801\uC6A9 \uC2E4\uD328: ${this.errorMessage(error)}`, 8e3);
      });
    }, 700);
  }
  async applyDraftSettings(options) {
    if (options?.unlocked) {
      return this.applyDraftSettingsUnlocked();
    }
    return this.enqueueSettingsLock(async () => {
      this.cancelPendingDraftApply();
      await this.applyDraftSettingsUnlocked();
      if (this.draftDirty) {
        this.scheduleDraftApply();
      }
    });
  }
  async applyDraftSettingsUnlocked() {
    return this.applyDraftSettingsInternal();
  }
  async applyDraftSettingsInternal() {
    this.draftDirty = false;
    const previous = cloneSettings(this.settings);
    const next = cloneSettings(this.draftSettings);
    const impact = settingsImpact(previous, next);
    if (impact === "none") return;
    if (previous.device !== next.device || previous.engine !== next.engine || previous.pythonExecutable !== next.pythonExecutable) {
      await this.prepareRuntime(next, true);
    }
    const previousWasRunning = this.backend.status.state !== "stopped";
    try {
      if (impact === "all" || impact === "vectors" || impact === "restart") {
        await this.backend.stop();
        this.settings = next;
        await this.saveSettings();
        await this.backend.start(false);
        await this.backend.waitUntilReady();
        if (impact === "all")
          await this.backend.call("rebuild_all", {}, 36e5);
        if (impact === "vectors")
          await this.backend.call("rebuild_vectors", {}, 36e5);
        if (!previousWasRunning && this.settings.loadPolicy === "manual")
          await this.backend.stop();
      } else {
        this.settings = next;
        await this.saveSettings();
        if (this.backend.status.state !== "stopped") {
          await this.backend.call("apply_search_config", hotConfig(next));
          if (impact === "scope" && this.isReady())
            await this.backend.call("reconcile", { mode: "fast" }, 6e5);
        }
      }
      if (!this.draftDirty) {
        this.syncDraftTo(this.settings);
      }
      if (impact === "all" || impact === "vectors" || impact === "restart") {
        new import_obsidian14.Notice(
          impact === "all" ? "\uC124\uC815\uC744 \uC801\uC6A9\uD558\uACE0 \uC804\uCCB4 \uC778\uB371\uC2A4\uB97C \uC7AC\uAD6C\uCD95\uD588\uC2B5\uB2C8\uB2E4." : impact === "vectors" ? "\uC124\uC815\uC744 \uC801\uC6A9\uD558\uACE0 \uBCA1\uD130 \uC778\uB371\uC2A4\uB97C \uC7AC\uAD6C\uCD95\uD588\uC2B5\uB2C8\uB2E4." : "\uC124\uC815\uC744 \uC801\uC6A9\uD558\uACE0 \uC11C\uBE44\uC2A4\uB97C \uC7AC\uC2DC\uC791\uD588\uC2B5\uB2C8\uB2E4."
        );
      }
    } catch (error) {
      await this.backend.stop().catch(() => void 0);
      this.settings = previous;
      await this.saveSettings();
      if (!this.draftDirty) {
        this.syncDraftTo(previous);
      }
      if (previousWasRunning) {
        await this.backend.start(false);
        await this.backend.waitUntilReady();
      }
      if (this.draftDirty) this.scheduleDraftApply();
      throw error;
    } finally {
      for (const view of this.aiSearchViews) view.refreshModelSelector();
    }
  }
  async ensureSanitizedConfig() {
    if (!this.startupConfigSanitized) {
      try {
        await this.backend.persistServiceConfig();
        this.startupConfigSanitized = true;
      } catch {
        new import_obsidian14.Notice(
          "Vault Search \uC2DC\uC791 \uC2E4\uD328: SERVICE_CONFIG_WRITE_FAILED",
          1e4
        );
        throw new Error("SERVICE_CONFIG_WRITE_FAILED");
      }
    }
  }
  async startBackend() {
    await this.ensureSanitizedConfig();
    await this.backend.start(false);
    const state = this.backend.status.state;
    if (state === "stopped" || state === "error" || state === "starting") {
      await this.prepareRuntime(this.settings, false);
      await this.backend.start(false);
    }
    this.settingTab?.display();
    void this.backend.ensureStarted().then(() => this.completeStartup()).catch(
      (error) => new import_obsidian14.Notice(
        `Vault Search \uC2DC\uC791 \uC2E4\uD328: ${this.errorMessage(error)}`,
        1e4
      )
    );
  }
  async installCudaRuntime() {
    return this.enqueueSettingsLock(async () => {
      this.cancelPendingDraftApply();
      await this.installCudaRuntimeInternal();
      if (this.draftDirty) {
        this.scheduleDraftApply();
      }
    });
  }
  async installCudaRuntimeInternal() {
    const current = await this.backend.inspectPython(
      this.settings.pythonExecutable
    );
    const cuda = await this.backend.managedRuntime("cuda");
    if (current?.cudaAvailable || cuda?.cudaAvailable) {
      new import_obsidian14.Notice(
        current?.cudaAvailable ? "\uD604\uC7AC \uB7F0\uD0C0\uC784\uC774 \uC774\uBBF8 CUDA\uB97C \uC0AC\uC6A9 \uC911\uC785\uB2C8\uB2E4." : "\uC124\uCE58\uB41C CUDA \uB7F0\uD0C0\uC784\uC774 \uC774\uBBF8 \uC0AC\uC6A9 \uAC00\uB2A5\uD569\uB2C8\uB2E4.",
        8e3
      );
      this.settingTab?.display();
      return;
    }
    if (!await this.backend.hasNvidiaGpu()) {
      throw new Error("NVIDIA GPU \uB610\uB294 \uB4DC\uB77C\uC774\uBC84\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.");
    }
    if (!await confirmRuntimeInstall(this.app, true)) return;
    const cpu = await this.backend.managedRuntime("cpu");
    const basePython = current?.baseExecutable || cpu?.baseExecutable || "python";
    new import_obsidian14.Notice(
      "CUDA \uB7F0\uD0C0\uC784\uC744 \uC124\uCE58\uD558\uACE0 \uC788\uC2B5\uB2C8\uB2E4. \uC218 \uBD84 \uC774\uC0C1 \uAC78\uB9B4 \uC218 \uC788\uC2B5\uB2C8\uB2E4.",
      1e4
    );
    const installed = await this.backend.installManagedRuntime(
      "cuda",
      basePython,
      (text) => {
        if (text)
          this.runtimeSummary = `CUDA \uC124\uCE58 \uC911: ${text.split(/\r?\n/).at(-1)}`;
      }
    );
    this.runtimeSummary = `\uB7F0\uD0C0\uC784: CUDA ${installed.cudaBuild || ""} / ${installed.deviceName || "GPU"}`;
    this.runtimeWarning = null;
    if (this.settings.device === "cpu") {
      const active = current || cpu;
      this.runtimeSummary = active ? `\uB7F0\uD0C0\uC784: CPU / PyTorch ${active.torchVersion} (CUDA \uB7F0\uD0C0\uC784 \uC124\uCE58\uB428)` : "\uB7F0\uD0C0\uC784: CPU (CUDA \uB7F0\uD0C0\uC784 \uC124\uCE58\uB428)";
      new import_obsidian14.Notice(
        "CUDA \uB7F0\uD0C0\uC784\uC744 \uC124\uCE58\uD588\uC2B5\uB2C8\uB2E4. \uD604\uC7AC CPU \uBA85\uC2DC \uC124\uC815\uC740 \uC720\uC9C0\uB429\uB2C8\uB2E4.",
        1e4
      );
      this.settingTab?.display();
      return;
    }
    const previous = cloneSettings(this.settings);
    const wasRunning = this.backend.status.state !== "stopped";
    try {
      if (wasRunning) await this.backend.stop();
      this.settings.pythonExecutable = installed.pythonExecutable;
      this.draftSettings.pythonExecutable = installed.pythonExecutable;
      if (wasRunning) {
        await this.backend.start(false);
        await this.backend.waitUntilReady();
        await this.backend.call("rebuild_vectors", {}, 36e5);
      }
      await this.saveSettings();
    } catch (error) {
      await this.backend.stop().catch(() => void 0);
      this.settings = previous;
      this.syncDraftTo(previous);
      await this.saveSettings();
      if (wasRunning) {
        await this.backend.start(false);
        await this.backend.waitUntilReady();
      }
      throw error;
    }
    new import_obsidian14.Notice("CUDA \uB7F0\uD0C0\uC784 \uC124\uCE58\uC640 \uC801\uC6A9\uC744 \uC644\uB8CC\uD588\uC2B5\uB2C8\uB2E4.", 1e4);
    this.settingTab?.display();
  }
  async startLazyBackend() {
    await this.ensureSanitizedConfig();
    await this.prepareRuntime(this.settings, false);
    await this.backend.start(true);
    await this.backend.waitUntilAvailable();
    this.settingTab?.display();
  }
  async ensureSearchStarted() {
    await this.ensureSanitizedConfig();
    if (this.backend.status.state === "stopped" || this.backend.status.state === "error") {
      await this.prepareRuntime(this.settings, false);
    }
    await this.backend.ensureStarted();
  }
  async provisionOnnx() {
    await this.ensureSanitizedConfig();
    if (this.backend.status.state === "stopped") {
      await this.prepareRuntime(this.settings, false);
      await this.backend.start(false);
      try {
        await this.backend.waitUntilAvailable();
      } catch {
      }
    }
    const result = await this.backend.call("provision_onnx", {}, 6e5);
    if (!result.provisioned) throw new Error("ONNX \uD30C\uC0DD \uBAA8\uB378 \uC0DD\uC131 \uC2E4\uD328");
    new import_obsidian14.Notice("ONNX \uD30C\uC0DD \uBAA8\uB378\uC744 \uC0DD\uC131\uD588\uC2B5\uB2C8\uB2E4. \uC11C\uBE44\uC2A4\uB97C \uC7AC\uC2DC\uC791\uD569\uB2C8\uB2E4.", 8e3);
    await this.restartBackend();
  }
  async provisionBackend() {
    await this.ensureSanitizedConfig();
    await this.backend.stop();
    await this.backend.ensureBackendProvisioned({ force: true });
    await this.refreshBackendInstall();
    new import_obsidian14.Notice("Python \uBC31\uC5D4\uB4DC\uB97C \uC124\uCE58\uD588\uC2B5\uB2C8\uB2E4. \uC11C\uBE44\uC2A4\uB97C \uC7AC\uC2DC\uC791\uD569\uB2C8\uB2E4.", 8e3);
    await this.restartBackend();
  }
  async stopBackend() {
    this.startupPrepared = false;
    await this.backend.stop();
    this.settingTab?.display();
  }
  async restartBackend() {
    this.startupPrepared = false;
    await this.ensureSanitizedConfig();
    await this.prepareRuntime(this.settings, false);
    await this.backend.restart();
    await this.completeStartup();
    this.settingTab?.display();
    new import_obsidian14.Notice("Vault Search Service\uB97C \uC7AC\uC2DC\uC791\uD588\uC2B5\uB2C8\uB2E4.");
  }
  async previewScope() {
    await this.ensureSearchStarted();
    return this.backend.call("preview_scope", {}, 12e4);
  }
  async reconcile(mode = "strict") {
    await this.ensureSearchStarted();
    const result = await this.backend.call(
      "reconcile",
      { mode },
      6e5
    );
    new import_obsidian14.Notice(
      result.rebuild_required ? `\uC7AC\uAD6C\uCD95 \uD544\uC694: ${result.reason}` : "\uC778\uB371\uC2A4 \uC99D\uBD84 \uB300\uC870\uB97C \uC644\uB8CC\uD588\uC2B5\uB2C8\uB2E4.",
      8e3
    );
    this.settingTab?.display();
  }
  async rebuildAll() {
    await this.ensureSearchStarted();
    new import_obsidian14.Notice("\uC804\uCCB4 \uC778\uB371\uC2A4 \uC7AC\uAD6C\uCD95\uC744 \uC2DC\uC791\uD569\uB2C8\uB2E4. \uBC31\uADF8\uB77C\uC6B4\uB4DC\uC5D0\uC11C \uC9C4\uD589\uB429\uB2C8\uB2E4.");
    void this.backend.call("rebuild_all", {}, 36e5).then((result) => {
      new import_obsidian14.Notice(
        `\uC804\uCCB4 \uC7AC\uAD6C\uCD95 \uC644\uB8CC: \uD30C\uC77C ${result.files}\uAC1C, \uCCAD\uD06C ${result.chunks}\uAC1C`,
        1e4
      );
      this.settingTab?.display();
    }).catch(
      (error) => new import_obsidian14.Notice(
        `Vault Search \uC7AC\uAD6C\uCD95 \uC2E4\uD328: ${this.errorMessage(error)}`,
        1e4
      )
    );
  }
  async rebuildVectors() {
    await this.ensureSearchStarted();
    new import_obsidian14.Notice("\uBCA1\uD130 \uC778\uB371\uC2A4 \uC7AC\uAD6C\uCD95\uC744 \uC2DC\uC791\uD569\uB2C8\uB2E4.");
    const result = await this.backend.call(
      "rebuild_vectors",
      {},
      36e5
    );
    new import_obsidian14.Notice(`\uBCA1\uD130 \uC7AC\uAD6C\uCD95 \uC644\uB8CC: \uCCAD\uD06C ${result.chunks}\uAC1C`, 1e4);
    this.settingTab?.display();
  }
  /** Clamp the agent-extension settings to their protocol bounds so a
   *  hand-edited data.json can never produce an invalid sidecar config. */
  normalizeAgentSettings(failedServerIds) {
    const s = this.settings;
    s.answerProjectRules = String(s.answerProjectRules || "").slice(0, 32e3);
    if (s.answerProjectRulesSource !== "agents-md")
      s.answerProjectRulesSource = "custom";
    s.mcpEnabled = Boolean(s.mcpEnabled);
    s.mcpServers = (Array.isArray(s.mcpServers) ? s.mcpServers : []).slice(
      0,
      20
    );
    for (const server of s.mcpServers) {
      server.id = String(server.id || "").slice(0, 64);
      server.name = String(server.name || "").slice(0, 64);
      server.command = String(server.command || "");
      server.args = (Array.isArray(server.args) ? server.args : []).map((arg) => String(arg)).slice(0, 64);
      server.envNames = (Array.isArray(server.envNames) ? server.envNames : []).map((name) => String(name)).slice(0, 32);
      server.cwd = String(server.cwd || "vault");
      server.transport = server.transport === "http" ? "http" : "stdio";
      if (server.transport === "http") {
        if (failedServerIds && failedServerIds.has(server.id)) {
          server.url = String(server.url || "");
          server.enabled = false;
        } else {
          server.url = toSafeOrigin(server.url);
        }
      } else {
        server.url = "";
      }
      server.enabled = server.enabled !== false;
      const policies = {};
      for (const [tool, policy] of Object.entries(server.toolPolicies || {})) {
        if (policy === "deny" || policy === "ask" || policy === "allow") {
          policies[tool] = policy;
        }
      }
      server.toolPolicies = policies;
    }
    s.skillsEnabled = Boolean(s.skillsEnabled);
    s.skillRoots = (Array.isArray(s.skillRoots) ? s.skillRoots : []).slice(
      0,
      20
    );
    for (const root of s.skillRoots) {
      root.id = String(root.id || "").slice(0, 64);
      root.path = String(root.path || "");
      root.enabled = root.enabled !== false;
    }
    s.enabledSkills = (Array.isArray(s.enabledSkills) ? s.enabledSkills : []).map((id) => String(id)).slice(0, 1e3);
  }
  // -------------------------------------------------------------------------
  // API agent extensions: project rules / MCP / skills
  // -------------------------------------------------------------------------
  /** Snapshot-import the vault-root AGENTS.md into the project rules draft.
   *  Deliberately a snapshot: later file edits never auto-apply (plan §7.1). */
  async importAgentsMd() {
    const file = this.app.vault.getAbstractFileByPath("AGENTS.md");
    if (!(file instanceof import_obsidian14.TFile)) {
      throw new Error("\uBCFC\uD2B8 \uB8E8\uD2B8\uC5D0 AGENTS.md \uD30C\uC77C\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.");
    }
    const content = await this.app.vault.read(file);
    if (!content.trim()) {
      throw new Error("AGENTS.md\uAC00 \uBE44\uC5B4 \uC788\uC2B5\uB2C8\uB2E4.");
    }
    const hash = (0, import_crypto5.createHash)("sha256").update(content, "utf8").digest("hex");
    this.draftSettings.answerProjectRules = content.slice(0, 32e3);
    this.draftSettings.answerProjectRulesSource = "agents-md";
    this.draftSettings.answerProjectRulesImportedAt = (/* @__PURE__ */ new Date()).toISOString();
    this.draftSettings.answerProjectRulesHash = hash.slice(0, 12);
    new import_obsidian14.Notice("AGENTS.md \uB0B4\uC6A9\uC744 \uAC00\uC838\uC654\uC2B5\uB2C8\uB2E4. \uC124\uC815 \uC801\uC6A9 \uD6C4 \uC800\uC7A5\uB429\uB2C8\uB2E4.", 6e3);
  }
  clearProjectRules() {
    this.draftSettings.answerProjectRules = "";
    this.draftSettings.answerProjectRulesSource = "custom";
    this.draftSettings.answerProjectRulesImportedAt = void 0;
    this.draftSettings.answerProjectRulesHash = void 0;
  }
  /** Open the Smart-Composer-style editor modal. Without an id this edits a
   *  fresh draft entry that is only committed to the settings list on save;
   *  cancelling a brand-new entry also purges any env values saved while
   *  filling the form so nothing orphaned survives (plan §12.3). */
  openMcpServerEditor(serverId) {
    const existing = (this.draftSettings.mcpServers || []).find(
      (server) => server.id === serverId
    );
    const working = existing ? {
      ...existing,
      args: [...existing.args],
      envNames: [...existing.envNames],
      toolPolicies: { ...existing.toolPolicies }
    } : {
      id: (0, import_crypto6.randomUUID)(),
      name: `\uC11C\uBC84 ${(this.draftSettings.mcpServers || []).length + 1}`,
      enabled: true,
      transport: "stdio",
      command: "",
      args: [],
      cwd: "vault",
      url: "",
      envNames: [],
      toolPolicies: {}
    };
    const coordinator = new McpTransactionCoordinator(this);
    new McpServerEditorModal(this, working, {
      hasEnvValue: (name) => this.hasMcpEnvValue(working.id, name),
      hasHttpUrl: () => this.hasMcpHttpUrl(working.id, working.url),
      onSave: (savedWorking, staged) => coordinator.saveServer(savedWorking, staged),
      onCancelledNew: () => {
        deleteServerSecrets(this.app, working);
      }
    }).open();
  }
  /** Remove a server in an atomic transaction via the coordinator. */
  async deleteMcpServer(serverId) {
    const coordinator = new McpTransactionCoordinator(this);
    await coordinator.deleteServer(serverId);
  }
  async saveMcpEnvValue(serverId, envName, value) {
    setMcpSecret(this.app, serverId, envName, value);
    await this.backend.sendMcpSecrets().catch(() => void 0);
  }
  /** Delete one env value from secret storage and drop it from the sidecar's
   *  in-memory snapshot immediately (fix §5). */
  async removeMcpEnvValue(serverId, envName) {
    deleteMcpSecret(this.app, serverId, envName);
    await this.backend.sendMcpSecrets().catch(() => void 0);
  }
  /** Best-effort snapshot push after any secret lifecycle change. */
  async notifyMcpSecretsChanged() {
    try {
      await this.backend.sendMcpSecrets();
    } catch {
    }
  }
  hasMcpEnvValue(serverId, envName) {
    return hasMcpEnvSecret(this.app, serverId, envName);
  }
  hasMcpHttpUrl(serverId, expectedServerUrl) {
    return hasMcpHttpUrl(this.app, serverId, expectedServerUrl);
  }
  async refreshMcpStatus() {
    return this.backend.call("mcp_status", {}, 15e3);
  }
  async refreshMcpTools() {
    return this.backend.call("mcp_refresh", {}, 6e4);
  }
  async refreshSkillsStatus() {
    return this.backend.call("skills_status", {}, 3e4);
  }
  async rescanSkills() {
    return this.backend.call(
      "skills_refresh",
      {},
      6e4
    );
  }
  registerCommands() {
    this.addCommand({
      id: "open-search",
      name: "Open search",
      callback: () => this.openSearch()
    });
    this.addCommand({
      id: "open-ai-search",
      name: "Open AI Vault Search",
      callback: () => void this.openAiSearchPanel()
    });
    this.addCommand({
      id: "ai-vault-search-sample-render",
      name: "AI Vault Search: \uBAA9\uB85D \uB80C\uB354\uB9C1 \uC0D8\uD50C \uBBF8\uB9AC\uBCF4\uAE30",
      callback: () => void this.renderSampleAnswer()
    });
    this.addCommand({
      id: "search-selected-text",
      name: "Search selected text",
      editorCallback: (editor) => this.openSearch(selectedTextQuery(editor))
    });
    this.addCommand({
      id: "start-service",
      name: "Start search service",
      callback: () => void this.startBackend()
    });
    this.addCommand({
      id: "stop-service",
      name: "Stop search service",
      callback: () => void this.stopBackend()
    });
    this.addCommand({
      id: "restart-service",
      name: "Restart search service",
      callback: () => void this.restartBackend()
    });
    this.addCommand({
      id: "reconcile-index",
      name: "Reconcile search index",
      callback: () => void this.reconcile()
    });
    this.addCommand({
      id: "rebuild-index",
      name: "Rebuild complete search index",
      callback: () => void this.rebuildAll()
    });
    this.addCommand({
      id: "rebuild-vectors",
      name: "Rebuild vector index",
      callback: () => void this.rebuildVectors()
    });
    this.addCommand({
      id: "install-search-wrapper",
      name: "Install/update agent search wrapper (search.ps1)",
      callback: () => {
        void this.runSearchWrapperInstall().then((result) => {
          new import_obsidian14.Notice(wrapperInstallNotice(result), 8e3);
        }).catch(
          (error) => new import_obsidian14.Notice(
            `Vault Search \uC624\uB958: ${this.errorMessage(error)}`,
            8e3
          )
        );
      }
    });
    this.addCommand({
      id: "copy-agent-rules",
      name: "Copy agent integration rules (Vault Search)",
      callback: () => {
        void this.copyAgentIntegrationRules();
      }
    });
    this.addCommand({
      id: "install-agent-integration",
      name: "Install agent integration (AGENTS.md + wrapper + skill)",
      callback: () => {
        void this.runAgentIntegrationInstall().then((result) => {
          new import_obsidian14.Notice(agentIntegrationNotice(result), 8e3);
        }).catch(
          (error) => new import_obsidian14.Notice(
            `Vault Search \uC624\uB958: ${this.errorMessage(error)}`,
            8e3
          )
        );
      }
    });
  }
  async refreshAgentIntegration() {
    this.agentIntegration = await agentIntegrationStatus(
      this.backend.vaultPath,
      this.backend.pluginDir
    );
    if (this._unloaded) return;
    this.settingTab?.display();
  }
  async runSearchWrapperInstall() {
    const result = await installSearchWrapper(this.backend.pluginDir);
    await this.refreshAgentIntegration();
    return result;
  }
  async copyAgentIntegrationRules() {
    return copyMarkdownToClipboard(buildAgentsRuleMarkdown(), (ok) => {
      new import_obsidian14.Notice(
        ok ? "\uC5D0\uC774\uC804\uD2B8 \uADDC\uCE59 \uB0B4\uC6A9\uC744 \uD074\uB9BD\uBCF4\uB4DC\uC5D0 \uBCF5\uC0AC\uD588\uC2B5\uB2C8\uB2E4." : "\uC5D0\uC774\uC804\uD2B8 \uADDC\uCE59 \uBCF5\uC0AC\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.",
        6e3
      );
    });
  }
  async runAgentIntegrationInstall() {
    const result = await installAgentIntegration(
      this.backend.vaultPath,
      this.backend.pluginDir
    );
    await this.refreshAgentIntegration();
    return result;
  }
  async prepareRuntime(target, interactive) {
    await this.backend.ensureBackendProvisioned();
    const cpu = await this.backend.managedRuntime("cpu");
    const cuda = await this.backend.managedRuntime("cuda");
    let current = null;
    if (isAutoPython(target.pythonExecutable)) {
      current = cuda || cpu;
      if (!current) {
        const system = await this.backend.inspectPython("python");
        if (system) current = system;
      }
    } else {
      current = await this.backend.inspectPython(target.pythonExecutable);
    }
    const choose = (python, summary) => {
      target.pythonExecutable = python;
      this.runtimeSummary = summary;
      this.runtimeWarning = null;
    };
    const persist = () => this.backend.writeMachinePython(target.pythonExecutable);
    const hasGpu = await this.backend.hasNvidiaGpu();
    const selection = selectRuntime(target.device, current, cpu, cuda, hasGpu);
    if (selection.kind === "error") throw new Error(selection.message);
    if (selection.kind === "selected") {
      const selected = selection.runtime;
      choose(
        selected.pythonExecutable,
        selected.cudaAvailable ? `\uB7F0\uD0C0\uC784: CUDA ${selected.cudaBuild || ""} / ${selected.deviceName || "GPU"}` : `\uB7F0\uD0C0\uC784: CPU / PyTorch ${selected.torchVersion}`
      );
      await persist();
      return;
    }
    if (selection.kind === "cpu-fallback" && !interactive) {
      target.pythonExecutable = selection.runtime.pythonExecutable;
      this.runtimeSummary = `\uB7F0\uD0C0\uC784: CPU / PyTorch ${selection.runtime.torchVersion}`;
      this.runtimeWarning = selection.warning;
      await persist();
      return;
    }
    const install = interactive && await confirmRuntimeInstall(this.app, target.device === "cuda");
    if (!install) {
      if (target.device === "cuda")
        throw new Error(
          interactive ? "CUDA \uB7F0\uD0C0\uC784 \uC124\uCE58\uAC00 \uCDE8\uC18C\uB418\uC5B4 \uC124\uC815\uC744 \uC801\uC6A9\uD558\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4." : "CUDA \uB7F0\uD0C0\uC784\uC774 \uC5C6\uC2B5\uB2C8\uB2E4. \uC124\uC815\uC5D0\uC11C CUDA \uB7F0\uD0C0\uC784\uC744 \uBA3C\uC800 \uC124\uCE58\uD574 \uC8FC\uC138\uC694."
        );
      const selected = selection.kind === "cpu-fallback" ? selection.runtime : cpu || current;
      if (!selected) throw new Error("\uC0AC\uC6A9 \uAC00\uB2A5\uD55C CPU \uAC80\uC0C9 \uB7F0\uD0C0\uC784\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.");
      target.pythonExecutable = selected.pythonExecutable;
      this.runtimeSummary = `\uB7F0\uD0C0\uC784: CPU / PyTorch ${selected.torchVersion}`;
      this.runtimeWarning = "NVIDIA GPU\uAC00 \uAC10\uC9C0\uB410\uC9C0\uB9CC CUDA \uB7F0\uD0C0\uC784\uC774 \uC124\uCE58\uB418\uC9C0 \uC54A\uC544 CPU\uB97C \uC0AC\uC6A9\uD569\uB2C8\uB2E4.";
      await persist();
      return;
    }
    const basePython = current?.baseExecutable || cpu?.baseExecutable || "python";
    try {
      new import_obsidian14.Notice(
        "CUDA \uB7F0\uD0C0\uC784\uC744 \uC124\uCE58\uD558\uACE0 \uC788\uC2B5\uB2C8\uB2E4. \uC218 \uBD84 \uC774\uC0C1 \uAC78\uB9B4 \uC218 \uC788\uC2B5\uB2C8\uB2E4.",
        1e4
      );
      const installed = await this.backend.installManagedRuntime(
        "cuda",
        basePython,
        (text) => {
          if (text)
            this.runtimeSummary = `CUDA \uC124\uCE58 \uC911: ${text.split(/\r?\n/).at(-1)}`;
        }
      );
      choose(
        installed.pythonExecutable,
        `\uB7F0\uD0C0\uC784: CUDA ${installed.cudaBuild || ""} / ${installed.deviceName || "GPU"}`
      );
    } catch (error) {
      if (target.device === "cuda") throw error;
      const selected = cpu || current;
      if (!selected) throw error;
      target.pythonExecutable = selected.pythonExecutable;
      this.runtimeSummary = `\uB7F0\uD0C0\uC784: CPU / PyTorch ${selected.torchVersion}`;
      this.runtimeWarning = `CUDA \uB7F0\uD0C0\uC784 \uC124\uCE58 \uC2E4\uD328\uB85C CPU\uB97C \uC0AC\uC6A9\uD569\uB2C8\uB2E4: ${this.errorMessage(error)}`;
    }
    await persist();
  }
  handleStatus(status) {
    this.settingTab?.updateBackendStatus(status);
    this.searchModal?.updateBackendStatus(status);
    for (const view of this.aiSearchViews) view.updateBackendStatus(status);
    if (status.state === "ready" || status.state === "ready_no_index") {
      if (this.startupPrepared) void this.queue?.flush();
      else void this.completeStartup();
    }
  }
  async completeStartup() {
    if (this.startupPrepared || this.startupInProgress || !this.isReady())
      return;
    this.startupInProgress = true;
    try {
      this.queue?.clear();
      if (this.settings.startupReconcile) {
        const result = await this.backend.call(
          "reconcile",
          { mode: "fast" },
          6e5
        );
        if (result.rebuild_required) {
          const status = this.backend.status;
          const action = status.recommended_action === "rebuild_vectors" ? "\uBCA1\uD130 \uC7AC\uAD6C\uCD95" : "\uC804\uCCB4 \uC7AC\uAD6C\uCD95";
          new import_obsidian14.Notice(
            `Vault Search \uC778\uB371\uC2A4\uC5D0 \uD638\uD658\uC131 \uBB38\uC81C\uAC00 \uC788\uC2B5\uB2C8\uB2E4. \uC124\uC815\uC5D0\uC11C ${action}\uC744 \uC2E4\uD589\uD558\uC138\uC694.`,
            8e3
          );
        }
      }
      this.startupPrepared = true;
    } finally {
      this.startupInProgress = false;
    }
    await this.queue?.flush();
  }
  isReady() {
    const state = this.backend.status.state;
    return state === "ready" || state === "ready_no_index";
  }
  errorMessage(error) {
    return error instanceof Error ? error.message : String(error);
  }
  openSearch(initialQuery = "") {
    this.searchModal?.close();
    this.searchModal = new VaultSearchModal(this, initialQuery);
    this.searchModal.open();
  }
  async openSearchResult(location, keepPanel = false) {
    const file = this.app.vault.getAbstractFileByPath(location.path);
    if (!(file instanceof import_obsidian14.TFile)) {
      new import_obsidian14.Notice(`\uD30C\uC77C\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4: ${location.path}`);
      return;
    }
    await this.app.workspace.getLeaf(keepPanel ? "tab" : false).openFile(file, {
      active: true,
      eState: { line: location.line - 1 }
    });
    if (!keepPanel) this.searchModal?.close();
  }
  async openAiSearchPanel(initialQuery = "") {
    const leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE_VAULT_AI_SEARCH)[0] ?? this.app.workspace.getRightLeaf(false);
    if (!leaf) {
      new import_obsidian14.Notice("AI Vault Search \uD328\uB110\uC744 \uC5F4 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.");
      return;
    }
    const currentState = leaf.getViewState();
    await leaf.setViewState({
      type: VIEW_TYPE_VAULT_AI_SEARCH,
      active: true,
      state: {
        ...currentState.state || {},
        ...initialQuery ? { query: initialQuery } : {}
      }
    });
    await this.app.workspace.revealLeaf(leaf);
  }
  registerAiView(view) {
    this.aiSearchViews.add(view);
  }
  /** Command handler for "목록 렌더링 샘플 미리보기": open the panel and
   *  render the fixed sample so list rendering can be checked without the
   *  model (answers vary per question, so a fixed sample is the only way to
   *  reproduce a rendering case). */
  async renderSampleAnswer() {
    await this.openAiSearchPanel();
    const view = [...this.aiSearchViews][0];
    if (!view) {
      new import_obsidian14.Notice("AI Vault Search \uD328\uB110\uC744 \uBA3C\uC800 \uC5F4\uC5B4 \uC8FC\uC138\uC694.");
      return;
    }
    view.renderSample();
  }
  unregisterAiView(view) {
    this.aiSearchViews.delete(view);
  }
  openSearchSettings() {
    const setting = this.app.setting;
    setting.open();
    setting.openTabById(this.manifest.id);
  }
  searchModalClosed(modal) {
    if (this.searchModal === modal) this.searchModal = null;
  }
};
