const express = require('express');
const { bundle } = require('@remotion/bundler');
const { renderMedia, selectComposition } = require('@remotion/renderer');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 8000;

// 1. Bundle the video once on startup (Faster for repeated renders)
// Make sure you have a valid Remotion project in /app/video-src
const entryPoint = path.join(process.cwd(), 'video-src', 'index.ts');
let bundleLocation;

const init = async () => {
  console.log("Bundling video... this may take a minute.");
  bundleLocation = await bundle({
    entryPoint,
    // If you need custom webpack config, add it here
  });
  console.log("Bundling complete:", bundleLocation);
};

// 2. The API Endpoint n8n will call
app.post('/render', async (req, res) => {
  try {
    const inputProps = req.body; // Data from AI Agent (Text, Images, Colors)
    const compositionId = 'MyVideo'; // The ID defined in your Root.tsx

    console.log("Received render request:", inputProps);

    // Select the composition
    const composition = await selectComposition({
      serveUrl: bundleLocation,
      id: compositionId,
      inputProps,
    });

    // Render the video to a temporary file
    const outputLocation = path.join(process.cwd(), `out-${Date.now()}.mp4`);
    
    await renderMedia({
      composition,
      serveUrl: bundleLocation,
      codec: 'h264',
      outputLocation,
      inputProps,
    });

    // Send the file back to n8n
    res.download(outputLocation, (err) => {
      if (err) console.error(err);
      // Cleanup file after sending
      fs.unlinkSync(outputLocation);
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

init().then(() => {
  app.listen(PORT, () => console.log(`Remotion Server running on port ${PORT}`));
});