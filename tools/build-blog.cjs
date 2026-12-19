// From the site root, with tailwindcss@3.4.17 and postcss installed: node tools/build-blog.cjs
const fs = require('node:fs');
const config = {
  content: ['./pages/blog.html','./js/blog.js'],
  darkMode:'class',
  theme:{extend:{colors:{darkBg:'#0d3b66',darkCard:'#114a80',darkBorder:'#1f5f9c'}}}
};
require('postcss')([require('tailwindcss')(config)])
  .process('@tailwind base; @tailwind components; @tailwind utilities;', {from:undefined})
  .then(result => fs.writeFileSync('css/blog-static.css', result.css));
