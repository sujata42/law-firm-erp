// const express = require("express");
// const router = express.Router();
// const controller = require("../controllers/filing.controller");
// const multer = require("multer"); // 1. Import Multer

// // 2. Configure Multer (Same as documents.routes.js)
// const storage = multer.diskStorage({
//   destination: function (req, file, cb) {
//     cb(null, "public/uploads/");
//   },
//   filename: function (req, file, cb) {
//     cb(null, Date.now() + "-" + file.originalname);
//   },
// });
// const upload = multer({ storage: storage });

// /*
// |--------------------------------------------------------------------------
// | FILING ROUTES
// |--------------------------------------------------------------------------
// */
// // 1. Workspace Dashboard (The UI)
// router.get("/:matterId", controller.workspace);

// // 2. Upload Pleadings (Fixes "Upload" tab)
// router.post("/:matterId/upload", upload.single("document_file"), controller.uploadPleading);

// // 3. Merge Pack (Fixes "Merge Pack" tab)
// router.post("/:matterId/merge", controller.saveMergePack);

// // 4. Checklist (Fixes "Filing Review" tab)
// // Checklist
// router.get("/pack/:packId/checklist", controller.getChecklist);
// router.put("/pack/:packId/checklist", controller.updateChecklist);

// // router.post("/:matterId/checklist", controller.updateChecklist);

// // 5. Pack Management
// router.post("/:matterId/pack", controller.createPack);
// router.get("/pack/:packId/export", controller.exportPack);

// // 6. Sub-Features (Fixes Indexing, Signatories, Oath tabs)
// // router.post("/:matterId/indexing", controller.saveIndexing);
// // router.post("/:matterId/signatories", controller.saveSignatories);
// // router.post("/:matterId/oath", controller.saveOath);


// // A. Mark Ready
// router.post("/pack/:packId/mark-ready", controller.markReady);

// // B. Export (Validated)
// router.post("/pack/:packId/export", controller.exportPackV2);

// // C. Export History
// router.get("/pack/:packId/exports", controller.getExportHistory);


// module.exports = router;


const express = require("express");
const router = express.Router();
const controller = require("../controllers/filing.controller");
const multer = require("multer");

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "public/uploads/"),
  filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname),
});
const upload = multer({ storage });

/* ================= WORKSPACE ================= */
router.get("/:matterId", controller.workspace);

/* ================= DOCUMENTS ================= */
router.post("/:matterId/upload", upload.single("document_file"), controller.uploadPleading);
router.post("/:matterId/merge", controller.saveMergePack);

/* ================= CHECKLIST ================= */
// IMPORTANT: checklist is matter-based (uses main pack internally)
router.post("/:matterId/checklist", controller.updateChecklist);

/* ================= PACK ================= */
router.post("/:matterId/pack", controller.createPack);

/* ================= READY + EXPORT ================= */
router.post("/pack/:packId/mark-ready", controller.markReady);
router.post("/pack/:packId/export", controller.exportPackV2);
router.get("/pack/:packId/exports", controller.getExportHistory);

module.exports = router;
