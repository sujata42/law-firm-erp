// const pool = require("../db");
// const { PDFDocument } = require('pdf-lib');  // <--- ADD THIS
// const fs = require('fs');                    // <--- ADD THIS
// const path = require('path');

// /*
// |--------------------------------------------------------------------------
// | HELPER: Get Main Pack ID
// |--------------------------------------------------------------------------
// */
// async function getOrCreateMainPack(matterId) {
//   const existing = await pool.query(
//     `SELECT id FROM filing_packs WHERE matter_id=$1 ORDER BY id ASC LIMIT 1`,
//     [matterId]
//   );
//   if (existing.rows.length) return existing.rows[0].id;

//   const created = await pool.query(
//     `INSERT INTO filing_packs (matter_id, name, pack_type) VALUES ($1, 'Main Bundle', 'Main Filing') RETURNING id`,
//     [matterId]
//   );
//   return created.rows[0].id;
// }

// /*
// |--------------------------------------------------------------------------
// | 1. WORKSPACE DASHBOARD
// |--------------------------------------------------------------------------
// */
// exports.workspace = async (req, res) => {
//   try {
//     const { matterId } = req.params;

//     // A. Checklist
//     let checklist = await pool.query(`SELECT * FROM filing_checklists WHERE matter_id = $1`, [matterId]);
//     if (checklist.rows.length === 0) {
//        checklist = await pool.query(`INSERT INTO filing_checklists (matter_id) VALUES ($1) RETURNING *`, [matterId]);
//     }

//     // B. Packs
//     const packs = await pool.query(`SELECT * FROM filing_packs WHERE matter_id = $1 ORDER BY created_at DESC`, [matterId]);

//     // C. Documents
//     const docs = await pool.query(
//       `SELECT id, title, document_type FROM documents WHERE matter_id = $1 ORDER BY created_at DESC`,
//       [matterId]
//     );

//     res.render("documents/efile", {
//       title: `Filing Workspace`,
//       matterId,
//       checklist: checklist.rows[0],
//       packs: packs.rows,
//       documents: docs.rows 
//     });
//   } catch (err) { console.error(err); res.status(500).send("Error loading workspace"); }
// };

// /*
// |--------------------------------------------------------------------------
// | 2. UPLOAD PLEADING
// |--------------------------------------------------------------------------
// */
// exports.uploadPleading = async (req, res) => {
//   try {
//     const { matterId } = req.params;
//     const { title, document_type } = req.body;
//     const filePath = req.file ? req.file.path : null;

//     const doc = await pool.query(
//       `INSERT INTO documents (title, document_type, matter_id) VALUES ($1, $2, $3) RETURNING id`,
//       [title, document_type, matterId]
//     );

//     await pool.query(
//       `INSERT INTO document_versions (document_id, version, file_path) VALUES ($1, 'v1', $2)`,
//       [doc.rows[0].id, filePath]
//     );

//     res.redirect(`/filing/${matterId}`);
//   } catch (err) { console.error("Upload Error:", err); res.status(500).send("Upload failed"); }
// };

// /*
// |--------------------------------------------------------------------------
// | 3. MERGE PACK
// |--------------------------------------------------------------------------
// */
// exports.saveMergePack = async (req, res) => {
//   try {
//     const { matterId } = req.params;
//     const { documents } = req.body; 
//     const packId = await getOrCreateMainPack(matterId);

//     await pool.query(`DELETE FROM filing_pack_documents WHERE pack_id = $1`, [packId]);

//     if (documents && documents.length > 0) {
//       for (const doc of documents) {
//         const docId = doc.id || doc.document_id; 
//         await pool.query(
//           `INSERT INTO filing_pack_documents (pack_id, document_id, sort_order) VALUES ($1, $2, $3)`,
//           [packId, docId, doc.order]
//         );
//       }
//     }
//     res.json({ success: true });
//   } catch (err) { console.error("Merge Error:", err); res.status(500).json({ success: false }); }
// };

// /*
// |--------------------------------------------------------------------------
// | 4. SUB-FEATURES (Indexing, Signatories, Oath)
// |--------------------------------------------------------------------------
// */
// exports.saveIndexing = async (req, res) => {
//   try {
//     const { matterId } = req.params;
//     const { items } = req.body;
//     const packId = await getOrCreateMainPack(matterId);

//     await pool.query(`DELETE FROM filing_index_items WHERE filing_pack_id = $1`, [packId]);
//     for (const i of items) {
//         await pool.query(`INSERT INTO filing_index_items (filing_pack_id, title, page_from, page_to) VALUES ($1, $2, $3, $4)`, [packId, i.title, i.from, i.to]);
//     }
//     res.json({ success: true });
//   } catch (err) { console.error(err); res.status(500).json({ success: false }); }
// };

// exports.saveSignatories = async (req, res) => {
//   try {
//     const { matterId } = req.params;
//     const { signatories } = req.body;
//     const packId = await getOrCreateMainPack(matterId);

//     await pool.query(`DELETE FROM filing_signatories WHERE filing_pack_id = $1`, [packId]);
//     for (const s of signatories) {
//         await pool.query(`INSERT INTO filing_signatories (filing_pack_id, role, name, method) VALUES ($1, $2, $3, $4)`, [packId, s.role, s.name, s.method]);
//     }
//     res.json({ success: true });
//   } catch (err) { console.error(err); res.status(500).json({ success: false }); }
// };

// exports.saveOath = async (req, res) => {
//   try {
//     const { matterId } = req.params;
//     const { oath_date, notes } = req.body;
//     const packId = await getOrCreateMainPack(matterId);

//     await pool.query(`DELETE FROM filing_oaths WHERE filing_pack_id = $1`, [packId]);
//     await pool.query(`INSERT INTO filing_oaths (filing_pack_id, oath_date, notes) VALUES ($1, $2, $3)`, [packId, oath_date, notes]);
//     res.json({ success: true });
//   } catch (err) { console.error(err); res.status(500).json({ success: false }); }
// };

// /*
// |--------------------------------------------------------------------------
// | 5. CHECKLIST (Updated with Missing Fields)
// |--------------------------------------------------------------------------
// */
// exports.updateChecklist = async (req, res) => {
//   try {
//     const { matterId } = req.params;
//     // Added: case_details_completed, pack_merged
//     const { 
//         parties_completed, 
//         facts_completed, 
//         case_details_completed, 
//         pleadings_uploaded, 
//         pack_merged, 
//         indexing_done, 
//         signatories_assigned, 
//         oath_uploaded, 
//         final_review_approved, 
//         status 
//     } = req.body;

//     // First ensure the column exists in DB (or update the query if you already added them)
//     // NOTE: If your DB table lacks 'pack_merged' or 'case_details_completed', run the ALTER TABLE query I provide below.
//     await pool.query(
//       `UPDATE filing_checklists SET 
//         parties_completed=$1, 
//         facts_completed=$2, 
//         case_details_completed=$3, 
//         pleadings_uploaded=$4, 
//         pack_merged=$5,
//         indexing_done=$6, 
//         signatories_assigned=$7, 
//         oath_uploaded=$8, 
//         final_review_approved=$9, 
//         status=$10 
//        WHERE matter_id=$11`,
//       [
//         !!parties_completed, 
//         !!facts_completed, 
//         !!case_details_completed, 
//         !!pleadings_uploaded, 
//         !!pack_merged, 
//         !!indexing_done, 
//         !!signatories_assigned, 
//         !!oath_uploaded, 
//         !!final_review_approved, 
//         status, 
//         matterId
//       ]
//     );
//     res.redirect(`/filing/${matterId}`);
//   } catch (err) { console.error(err); res.status(500).send("Checklist failed"); }
// };

// /*
// |--------------------------------------------------------------------------
// | 6. PACK & EXPORT (Implemented)
// |--------------------------------------------------------------------------
// */
// exports.createPack = async (req, res) => {
//     try {
//         const { matterId } = req.params;
//         const { name, pack_type, selected_docs } = req.body;

//         // 1. Create the Pack
//         const newPack = await pool.query(
//             `INSERT INTO filing_packs (matter_id, name, pack_type) VALUES ($1, $2, $3) RETURNING id`,
//             [matterId, name, pack_type]
//         );
//         const packId = newPack.rows[0].id;

//         // 2. Add Selected Documents (if any)
//         if (selected_docs) {
//             // Ensure array (handle single selection vs multiple)
//             const docIds = Array.isArray(selected_docs) ? selected_docs : [selected_docs];
            
//             let order = 1;
//             for (const docId of docIds) {
//                 await pool.query(
//                     `INSERT INTO filing_pack_documents (pack_id, document_id, sort_order) VALUES ($1, $2, $3)`,
//                     [packId, docId, order++]
//                 );
//             }
//         }

//         res.redirect(`/filing/${matterId}`);
//     } catch (err) { 
//         console.error("Create Pack Error:", err); 
//         res.status(500).send("Failed to create pack"); 
//     }
// };

// exports.exportPack = async (req, res) => {
//     try {
//         const { packId } = req.params;
//         console.log(`\n--- STARTING EXPORT FOR PACK #${packId} ---`);

//         // 1. Fetch documents
//         const result = await pool.query(`
//             SELECT dv.file_path, d.title 
//             FROM filing_pack_documents fpd
//             JOIN document_versions dv ON fpd.document_id = dv.document_id
//             JOIN documents d ON d.id = fpd.document_id
//             WHERE fpd.pack_id = $1
//             ORDER BY fpd.sort_order ASC
//         `, [packId]);

//         if (result.rows.length === 0) {
//             console.log("No documents found in DB for this pack.");
//             return res.status(404).send("No documents found in this pack.");
//         }

//         const mergedPdf = await PDFDocument.create();
//         let pagesAdded = 0;

//         // 2. Loop through files
//         for (const row of result.rows) {
//             console.log(`Processing: ${row.title} | Path from DB: ${row.file_path}`);

//             if (row.file_path) {
//                 // Fix for Windows/Mac path differences
//                 // Ensure we strip any leading slashes/dots to let path.resolve work from root
//                 const cleanDbPath = row.file_path.replace(/^(\\ | \/)/, ''); 
                
//                 // Construct Absolute Path
//                 const absolutePath = path.resolve(__dirname, '../../', cleanDbPath);
//                 console.log(`   -> Looking for file at: ${absolutePath}`);

//                 if (fs.existsSync(absolutePath)) {
//                     // Check if it is actually a PDF
//                     if (absolutePath.toLowerCase().endsWith('.pdf')) {
//                         try {
//                             const pdfBytes = fs.readFileSync(absolutePath);
//                             const pdf = await PDFDocument.load(pdfBytes);
//                             const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
//                             copiedPages.forEach((page) => mergedPdf.addPage(page));
//                             console.log(`   -> Success: Added ${copiedPages.length} pages.`);
//                             pagesAdded++;
//                         } catch (pdfErr) {
//                             console.error(`   -> Error loading PDF: ${pdfErr.message}`);
//                         }
//                     } else {
//                         console.log("   -> Skipped: File is not a PDF (Merger currently only supports .pdf)");
//                         // Optional: Add a blank page with text saying "File X was not a PDF"
//                         const page = mergedPdf.addPage();
//                         page.drawText(`Skipped non-PDF file: ${row.title}`, { x: 50, y: 700 });
//                         pagesAdded++;
//                     }
//                 } else {
//                     console.error("   -> Error: File NOT FOUND on disk.");
//                 }
//             }
//         }

//         console.log(`--- EXPORT COMPLETE: ${pagesAdded} docs merged ---\n`);

//         if (pagesAdded === 0) {
//             // Add one page so the PDF isn't corrupt
//             const page = mergedPdf.addPage();
//             page.drawText('No valid PDF documents were found in this pack.', { x: 50, y: 700 });
//         }

//         const pdfBuffer = await mergedPdf.save();

//         res.setHeader('Content-Disposition', `attachment; filename=Filing_Pack_${packId}.pdf`);
//         res.setHeader('Content-Type', 'application/pdf');
//         res.send(Buffer.from(pdfBuffer));

//     } catch (err) {
//         console.error("Export Error:", err);
//         res.status(500).send("Error generating PDF: " + err.message);
//     }
// };


// new code 

const pool = require("../db");
const { PDFDocument } = require("pdf-lib");
const fs = require("fs");
const path = require("path");

/*
|--------------------------------------------------------------------------
| HELPER: Get or Create Main Filing Pack
|--------------------------------------------------------------------------
*/
async function getOrCreateMainPack(matterId) {
  const existing = await pool.query(
    `SELECT id FROM filing_packs WHERE matter_id = $1 ORDER BY id ASC LIMIT 1`,
    [matterId]
  );

  if (existing.rows.length) return existing.rows[0].id;

  const created = await pool.query(
    `INSERT INTO filing_packs (matter_id, name, type)
     VALUES ($1, 'Main Filing', 'MAIN')
     RETURNING id`,
    [matterId]
  );

  return created.rows[0].id;
}

/*
|--------------------------------------------------------------------------
| 1. WORKSPACE DASHBOARD
|--------------------------------------------------------------------------
*/
exports.workspace = async (req, res) => {
  try {
    const { matterId } = req.params;
    const packId = await getOrCreateMainPack(matterId);

    // Checklist (pack-based)
    let checklist = await pool.query(
      `SELECT * FROM filing_checklists WHERE filing_pack_id = $1`,
      [packId]
    );

    if (checklist.rows.length === 0) {
      checklist = await pool.query(
        `INSERT INTO filing_checklists
         (filing_pack_id, item_key, item_label, status)
         VALUES ($1, 'AUTO', 'Filing Review Checklist', 'NOT_STARTED')
         RETURNING *`,
        [packId]
      );
    }

    // Packs
    const packs = await pool.query(
      `SELECT * FROM filing_packs WHERE matter_id = $1 ORDER BY created_at DESC`,
      [matterId]
    );

    // Documents
    const docs = await pool.query(
      `SELECT id, title, document_type
       FROM documents
       WHERE matter_id = $1
       ORDER BY created_at DESC`,
      [matterId]
    );

    res.render("documents/efile", {
      title: "Filing Workspace",
      matterId,
      packId,
      checklist: checklist.rows[0],
      packs: packs.rows,
      documents: docs.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).send("Error loading workspace");
  }
};

/*
|--------------------------------------------------------------------------
| 2. UPLOAD PLEADING
|--------------------------------------------------------------------------
*/
exports.uploadPleading = async (req, res) => {
  try {
    const { matterId } = req.params;
    const { title, document_type } = req.body;
    const filePath = req.file ? req.file.path : null;

    const doc = await pool.query(
      `INSERT INTO documents (title, document_type, matter_id)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [title, document_type, matterId]
    );

    await pool.query(
      `INSERT INTO document_versions (document_id, version, file_path)
       VALUES ($1, 'v1', $2)`,
      [doc.rows[0].id, filePath]
    );

    res.redirect(`/filing/${matterId}`);
  } catch (err) {
    console.error("Upload Error:", err);
    res.status(500).send("Upload failed");
  }
};

/*
|--------------------------------------------------------------------------
| 3. MERGE PACK (DOCUMENT ORDER)
|--------------------------------------------------------------------------
*/
exports.saveMergePack = async (req, res) => {
  try {
    const { matterId } = req.params;
    const { documents } = req.body;
    const packId = await getOrCreateMainPack(matterId);

    await pool.query(
      `DELETE FROM filing_pack_documents WHERE filing_pack_id = $1`,
      [packId]
    );

    if (Array.isArray(documents)) {
      for (const doc of documents) {
        await pool.query(
          `INSERT INTO filing_pack_documents
           (filing_pack_id, document_id, sort_order)
           VALUES ($1, $2, $3)`,
          [packId, doc.document_id, doc.order]
        );
      }
    }

    res.json({ success: true });
  } catch (err) {
    console.error("Merge Error:", err);
    res.status(500).json({ success: false });
  }
};

/*
|--------------------------------------------------------------------------
| 4. CHECKLIST UPDATE
|--------------------------------------------------------------------------
*/
exports.getChecklist = async (req, res) => {
  const { packId } = req.params;

  const result = await pool.query(
    `SELECT * FROM filing_checklists WHERE filing_pack_id = $1`,
    [packId]
  );

  if (!result.rows.length) {
    return res.status(404).json({ error: "Checklist not found" });
  }

  res.json(result.rows[0]);
};

exports.updateChecklist = async (req, res) => {
  try {
    const { packId } = req.params;
    const { case_details_completed, pack_merged } = req.body;

    const status =
      case_details_completed && pack_merged
        ? "COMPLETED"
        : "IN_PROGRESS";

    await pool.query(
      `UPDATE filing_checklists
       SET case_details_completed = $1,
           pack_merged = $2,
           status = $3,
           updated_at = now()
       WHERE filing_pack_id = $4`,
      [
        !!case_details_completed,
        !!pack_merged,
        status,
        packId
      ]
    );

    res.json({ success: true, status });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Checklist update failed" });
  }
};

// exports.updateChecklist = async (req, res) => {
//   try {
//     const { matterId } = req.params;
//     const packId = await getOrCreateMainPack(matterId);

//     const {
//       case_details_completed,
//       pack_merged,
//       status,
//     } = req.body;

//     await pool.query(
//       `UPDATE filing_checklists
//        SET case_details_completed = $1,
//            pack_merged = $2,
//            status = $3,
//            updated_at = now()
//        WHERE filing_pack_id = $4`,
//       [
//         !!case_details_completed,
//         !!pack_merged,
//         status || "IN_PROGRESS",
//         packId,
//       ]
//     );

//     res.redirect(`/filing/${matterId}`);
//   } catch (err) {
//     console.error(err);
//     res.status(500).send("Checklist failed");
//   }
// };

/*
|--------------------------------------------------------------------------
| 5. CREATE FILING PACK
|--------------------------------------------------------------------------
*/
exports.createPack = async (req, res) => {
  try {
    const { matterId } = req.params;
    const { name, pack_type, selected_docs } = req.body;

    // 1. Check if pack already exists for this matter + type
    const existingPack = await pool.query(
      `SELECT id FROM filing_packs 
       WHERE matter_id = $1 AND type = $2
       LIMIT 1`,
      [matterId, pack_type]
    );

    let packId;

    if (existingPack.rows.length > 0) {
      // Use existing pack
      packId = existingPack.rows[0].id;
    } else {
      // Create new pack
      const created = await pool.query(
        `INSERT INTO filing_packs (matter_id, name, type)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [matterId, name, pack_type]
      );
      packId = created.rows[0].id;
    }

    // 2. Insert documents (replace old order)
    if (selected_docs && selected_docs.length > 0) {
      await pool.query(
        `DELETE FROM filing_pack_documents WHERE filing_pack_id = $1`,
        [packId]
      );

      const docs = Array.isArray(selected_docs)
        ? selected_docs
        : [selected_docs];

      let order = 1;
      for (const docId of docs) {
        await pool.query(
          `INSERT INTO filing_pack_documents
           (filing_pack_id, document_id, sort_order)
           VALUES ($1, $2, $3)`,
          [packId, docId, order++]
        );
      }
    }

    return res.json({
      success: true,
      pack_id: packId
    });

  } catch (err) {
    console.error("Create Pack Error:", err);
    res.status(500).json({
      success: false,
      message: err.message
    });
  }
};


// exports.createPack = async (req, res) => {
//   try {
//     const { matterId } = req.params;
//     const { name, pack_type, selected_docs } = req.body;

//     const newPack = await pool.query(
//       `INSERT INTO filing_packs (matter_id, name, type)
//        VALUES ($1, $2, $3)
//        RETURNING id`,
//       [matterId, name, pack_type]
//     );

//     const packId = newPack.rows[0].id;

//     if (selected_docs) {
//       const docs = Array.isArray(selected_docs)
//         ? selected_docs
//         : [selected_docs];

//       let order = 1;
//       for (const docId of docs) {
//         await pool.query(
//           `INSERT INTO filing_pack_documents
//            (filing_pack_id, document_id, sort_order)
//            VALUES ($1, $2, $3)`,
//           [packId, docId, order++]
//         );
//       }
//     }

//     res.redirect(`/filing/${matterId}`);
//   } catch (err) {
//     console.error("Create Pack Error:", err);
//     res.status(500).send("Failed to create pack");
//   }
// };

/*
|--------------------------------------------------------------------------
| 6. EXPORT PACK AS PDF (v1)
|--------------------------------------------------------------------------
*/
exports.exportPack = async (req, res) => {
  try {
    const { packId } = req.params;

    const result = await pool.query(
      `SELECT dv.file_path, d.title
       FROM filing_pack_documents fpd
       JOIN document_versions dv ON dv.document_id = fpd.document_id
       JOIN documents d ON d.id = fpd.document_id
       WHERE fpd.filing_pack_id = $1
       ORDER BY fpd.sort_order ASC`,
      [packId]
    );

    const mergedPdf = await PDFDocument.create();

    for (const row of result.rows) {
      if (!row.file_path) continue;

      const absPath = path.resolve(__dirname, "../../", row.file_path);
      if (!fs.existsSync(absPath)) continue;

      if (absPath.toLowerCase().endsWith(".pdf")) {
        const pdfBytes = fs.readFileSync(absPath);
        const pdf = await PDFDocument.load(pdfBytes);
        const pages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
        pages.forEach((p) => mergedPdf.addPage(p));
      }
    }

    const pdfBuffer = await mergedPdf.save();

    res.setHeader(
      "Content-Disposition",
      `attachment; filename=Filing_Pack_${packId}.pdf`
    );
    res.setHeader("Content-Type", "application/pdf");
    res.send(Buffer.from(pdfBuffer));
  } catch (err) {
    console.error("Export Error:", err);
    res.status(500).send("Error generating PDF");
  }
};



/*
|--------------------------------------------------------------------------
| 7. MARK PACK AS READY (Checklist Gated)
|--------------------------------------------------------------------------
*/

exports.markReady = async (req, res) => {
  const { id: packId } = req.params;

  const checklist = await pool.query(
    `SELECT * FROM filing_checklists WHERE filing_pack_id=$1`,
    [packId]
  );

  if (!checklist.rows.length) {
    return res.status(400).json({ error: "Checklist not found" });
  }

  const pending = [];
  const row = checklist.rows[0];

  if (!row.case_details_completed) pending.push("Case details");
  if (!row.pack_merged) pending.push("Pack not merged");

  if (pending.length) {
    return res.status(400).json({
      error: "Checklist incomplete",
      pending_items: pending
    });
  }

  await pool.query(
    `UPDATE filing_packs SET ready_to_file=true WHERE id=$1`,
    [packId]
  );

  res.json({ success: true });
};

// exports.markPackReady = async (req, res) => {
//   try {
//     const { packId } = req.params;

//     // 1. Fetch checklist items
//     const checklist = await pool.query(
//       `SELECT item_label
//        FROM filing_checklists
//        WHERE filing_pack_id = $1
//          AND completed = false`,
//       [packId]
//     );

//     // 2. Block if checklist incomplete
//     if (checklist.rows.length > 0) {
//       return res.status(400).json({
//         success: false,
//         message: "Checklist incomplete",
//         pending: checklist.rows.map(i => i.item_label)
//       });
//     }

//     // 3. Mark pack READY
//     await pool.query(
//       `UPDATE filing_packs
//        SET status = 'READY', updated_at = now()
//        WHERE id = $1`,
//       [packId]
//     );

//     res.json({ success: true });
//   } catch (err) {
//     console.error("Mark Ready Error:", err);
//     res.status(500).json({ success: false });
//   }
// };


/*
|--------------------------------------------------------------------------
| 8. EXPORT PACK (Validated + History)
|--------------------------------------------------------------------------
*/
exports.exportPackV2 = async (req, res) => {
  try {
    const { packId } = req.params;

    // 1. Validate pack status
    const pack = await pool.query(
  `SELECT ready_to_file FROM filing_packs WHERE id = $1`,
  [packId]
);

if (!pack.rows.length || pack.rows[0].ready_to_file !== true) {
  return res.status(400).send("Pack not ready for export");
}

    // const pack = await pool.query(
    //   `SELECT status FROM filing_packs WHERE id = $1`,
    //   [packId]
    // );

    // if (!pack.rows.length || pack.rows[0].status !== 'READY') {
    //   return res.status(400).send("Pack not ready for export");
    // }

    // 2. Validate documents
    const docs = await pool.query(
      `SELECT fpd.document_id, fpd.sort_order, dv.file_path
       FROM filing_pack_documents fpd
       JOIN document_versions dv ON dv.document_id = fpd.document_id
       WHERE fpd.filing_pack_id = $1
       ORDER BY fpd.sort_order`,
      [packId]
    );

    if (docs.rows.length === 0) {
      return res.status(400).send("No documents in pack");
    }

    // 3. Create export job
    const job = await pool.query(
      `INSERT INTO filing_export_jobs
       (filing_pack_id, status)
       VALUES ($1, 'QUEUED')
       RETURNING id`,
      [packId]
    );

    const exportId = job.rows[0].id;
    const mergedPdf = await PDFDocument.create();

    // 4. Merge PDFs
    for (const row of docs.rows) {
      const absPath = path.resolve(__dirname, "../../", row.file_path);
      if (!fs.existsSync(absPath)) continue;

      if (absPath.toLowerCase().endsWith(".pdf")) {
        const bytes = fs.readFileSync(absPath);
        const pdf = await PDFDocument.load(bytes);
        const pages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
        pages.forEach(p => mergedPdf.addPage(p));
      }
    }

    const buffer = await mergedPdf.save();

    // 5. Update export job
    await pool.query(
      `UPDATE filing_export_jobs
       SET status='READY', file_url=$1
       WHERE id=$2`,
      [`/filing/exports/${exportId}.pdf`, exportId]
    );

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=Filing_Pack_${packId}.pdf`
    );
    res.send(Buffer.from(buffer));

  } catch (err) {
    console.error("Export Error:", err);
    res.status(500).send("Export failed");
  }
};


/*
|--------------------------------------------------------------------------
| 9. EXPORT HISTORY
|--------------------------------------------------------------------------
*/
exports.getExportHistory = async (req, res) => {
  try {
    const { packId } = req.params;

    const history = await pool.query(
      `SELECT id, status, file_url, created_at
       FROM filing_export_jobs
       WHERE filing_pack_id = $1
       ORDER BY created_at DESC`,
      [packId]
    );

    res.json(history.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json([]);
  }
};

// exports.getExportHistory = async (req, res) => {
//   try {
//     const { packId } = req.params;

//     const history = await pool.query(
//       `SELECT id, status, file_url, created_at
//        FROM filing_export_jobs
//        WHERE filing_pack_id = $1
//        ORDER BY created_at DESC`,
//       [packId]
//     );

//     res.json(history.rows);
//   } catch (err) {
//     console.error(err);
//     res.status(500).json([]);
//   }
// };
