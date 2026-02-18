#!/usr/bin/env node

const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const sizes = {
  'favicon-16': 16,
  'favicon-32': 32,
  'logo-128': 128,
  'logo-192': 192,
  'logo-512': 512,
  'apple-touch-icon': 180,
};

async function generatePNGs() {
  const publicDir = path.join(__dirname, '..', 'public');
  
  // Leggi gli SVG
  const logoSvg = fs.readFileSync(path.join(publicDir, 'logo.svg'));
  const previewSvg = fs.readFileSync(path.join(publicDir, 'preview.svg'));
  
  console.log('🎨 Generating PNG images...\n');
  
  // Genera i logo in varie dimensioni
  for (const [name, size] of Object.entries(sizes)) {
    try {
      await sharp(logoSvg)
        .resize(size, size)
        .png({ quality: 95 })
        .toFile(path.join(publicDir, `${name}.png`));
      
      console.log(`✅ ${name}.png (${size}x${size})`);
    } catch (err) {
      console.error(`❌ Error generating ${name}:`, err.message);
    }
  }
  
  // Genera il preview
  try {
    await sharp(previewSvg)
      .resize(1200, 630)
      .png({ quality: 95 })
      .toFile(path.join(publicDir, 'preview.png'));
    console.log('✅ preview.png (1200x630)');
  } catch (err) {
    console.error('❌ Error generating preview:', err.message);
  }
  
  console.log('\n🎉 All PNGs generated successfully!');
}

generatePNGs().catch(console.error);
