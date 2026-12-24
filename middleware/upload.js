import multer from 'multer';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export const WRONG_TYPE_MESSAGE = 'Only PNG, JPG, and WEBP images are allowed';

const upload = multer({
  // Keep the file in memory, so nothing is saved until we've checked it
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  // This type is only what the sender claims. The route checks the real bytes too.
  fileFilter: (req, file, callback) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) return callback(null, true);
    callback(new multer.MulterError('WRONG_TYPE'));
  },
}).single('image');

const MESSAGES = {
  LIMIT_FILE_SIZE: 'File too large, max 5 MB',
  WRONG_TYPE: WRONG_TYPE_MESSAGE,
  LIMIT_UNEXPECTED_FILE: 'Send one file, in a field named "image"',
};

// Reads the image into req.file, and turns any upload problem into a 400
export function receiveImage(req, res, next) {
  upload(req, res, (err) => {
    if (!err) return next();
    res.status(400).json({ error: MESSAGES[err.code] ?? 'The upload could not be read' });
  });
}
