/**
 * Bits of HTML as the storefront's pages have them, each what the `<main>` of a
 * page holds, for the Markdown twins (`<page>.md`). Beside them `golden.mjs`
 * reads whole pages (`backend/tests/content/golden/pages`): pages of the
 * original, cut down to what a twin is made from.
 */
export const MARKDOWN_SAMPLES = {
  'paragraphs': `<p>One</p><p>Two <b>bold</b> and <i>it</i>.</p>`,
  'line breaks': `<p>One<br>two<br><br>three</p>`,
  'words of neighbours': `<div><span>a</span><span>b</span></div><div>c</div>d`,
  'spaces in a line': `<div>a <span> b </span> c</div>`,
  'spaces around a line': `  <p>  x  y
 z </p>  <p> <b> q </b>r</p>`,
  'lists': `<ul><li>a</li><li><p>b</p><p>c</p></li><li><div>d</div><div>e</div>f</li><li><h3>T</h3>g</li><li>x<ul><li>y</li><li>z</li></ul></li></ul>`,
  'numbered lists': `<ol><li>a</li><li>b<ul><li>c</li></ul></li></ol><ol start="4"><li>d</li></ol>`,
  'headings': `<h1>A <em>b</em></h1>t<h2><a href='/x'>L</a></h2><h3></h3><h2>C <br>D</h2>`,
  'links': `<a href='/x'><h3>T</h3><p>p</p></a><a href='#z'>frag</a><a href='https://shop.example/x'>https://shop.example/x</a><a href='/y?utm_source=a&b=1'>y</a><a>none</a><a href=''>e</a>`,
  'a table': `<table><thead><tr><th>A</th><th align='right'>B</th></tr></thead><tbody><tr><td>1</td><td>2 <b>x</b></td></tr><tr><td>a|b</td><td><p>p</p><p>q</p></td></tr></tbody></table><p>z</p>`,
  'details': `<details><summary>S <b>x</b></summary><p>body</p></details><details><summary>S2</summary>b2</details>`,
  'a figure': `<figure><img src='/a.png' alt='A'><figcaption>Cap</figcaption></figure><p>n</p>`,
  'code': `<p>use <code>a\`b</code> now</p><pre><code class='language-js'>let a = 1

b</code></pre><pre>plain
 x</pre>`,
  'a rule': `<p>a</p><hr><p>b</p>`,
  'characters of Markdown': `<p>1. not * list _x_ [y] &lt;b&gt; #h \`t\` ~a~ a_b</p><p># h</p><p>- d</p><p>+ e</p><p>12) f</p><p>&amp;amp; &amp; x</p><p>&gt; g</p>`,
  'small marks': `<p><span>10 €</span><s>12 €</s><span>min</span></p><p>a<sub>2</sub>b<sup>3</sup><mark>m</mark><u>u</u><q>q</q><small>s</small><kbd>k</kbd></p>`,
  'what a visitor does not see': `<p hidden>x</p><p style='display:none'>y</p><button>b</button><nav>n</nav><footer>f</footer><form>q</form><aside>a</aside><p>k</p><span style='position:absolute'>sr</span><svg><title>i</title><path/></svg>`,
  'elements of the app': `<app-a><p>a</p></app-a><app-b><span>b</span></app-b><app-c>c</app-c><!--x-->d`,
  'sections': `<section>a</section><article>b</article><header>c</header><div><div><div>d</div></div></div><section><h2>H</h2><div><a href='/z'>z</a></div></section>`,
  'entities': `<p>a&nbsp;b &euro; &#8364; x&nbsp;</p><p>tel <a href='tel:+30'>+30</a> <a href='mailto:a@b.c'>a@b.c</a></p>`,
  'marks in marks': `<p><strong><em>x</em></strong> <a href='/q'><strong>b</strong></a><strong></strong><b> </b>y</p><p><b>a</b><b>c</b></p>`,
  'a picture in a link': `<a href='/1'><img src='/1.png' alt='One'><span>One</span><span>7</span></a><a href='/2'>Two</a>`,
  'cards in a list': `<ul><li><a href='/1'><div><h3>T</h3></div></a> <p>desc</p><div>x</div></li><li></li><li><img src='/z.png' alt='z'><span>N</span><div><p>V</p><a href='/v'><h3>V1</h3><span>see</span></a></div></li></ul>`,
  'headings in a list': `<ul><li><span>10%</span><h3>W</h3><p>Code <code>X</code></p></li><li><div><h3>Q</h3><div><p>r</p></div></div></li></ul>`,
  'terms in groups': `<dl><div><dt>T</dt><dd>D</dd></div><div><dt>U</dt><dd><a href='/x'>x</a></dd></div></dl>`,
  'details between text': `<p>a</p><details><summary>S</summary>b</details>c`,
  'details with a heading': `<div><details><summary><h3>Q</h3></summary><div><p>x</p><p>y</p></div></details></div><details><summary>Q2</summary><div>z</div></details>`,
  'a quote in a list': `<ul><li>a<blockquote>q</blockquote>b</li></ul>`,
  'quotes': `<blockquote>a<br>b</blockquote><blockquote><ul><li>x</li></ul><cite>me</cite></blockquote>`,
  'code in a list': `<ul><li>a<pre><code>x
y</code></pre>b</li></ul>`,
  'a table with a caption': `<table><caption>Cap</caption><tr><th>A</th></tr><tr><td><ul><li>x</li></ul><h3>q</h3>a<br>b</td></tr><tr><td><a href='/a|b'>l|k</a><code>a|b</code></td></tr></table>`,
  'a table in a list': `<ul><li>a<table><tr><td>1</td></tr></table></li></ul>`,
  'ampersands': `<p>R&D</p><p>R&amp;D co</p><p>AT&T;</p><p>&amp;lt; &amp;#39; &amp;</p><p>a &lt; b &lt;b x</p><p>a &gt; b</p>`,
  'links in the page': `<a href='#sec-one'>1</a><a href='#nope'>2</a><h2 id='sec-one'>Sec One</h2><h2><a href='#sec-one'>x</a></h2>`,
  'addresses as text': `<p><a href='https://a.b/c'>https://a.b/c</a> <a href='mailto:a@b.c'>mailto:a@b.c</a> <a href='https://a.b'>a.b</a></p>`,
  'pictures in text': `<p>text<img src='/a b.png' alt='A [x] *y*'>text</p><p><img src='/a.png?utm_source=1&w=2' alt='&quot;q&quot;'></p><img alt='no src'>`,
  'blocks in a list': `<ul><li><div>a</div>b<div>c</div></li><li>a <span>b</span><div>.c</div></li><li><p>x</p>y</li><li><p>x</p><div>y</div><p>z</p></li><li><h3>h</h3><h4>i</h4></li><li>a<h3>h</h3></li><li><img src='/a.png' alt='A'><p>x</p></li></ul>`,
  'lists in lists': `<ul><li>a<ul><li>b<ul><li>c</li></ul></li></ul>tail</li><li>z</li></ul><ul><li>q</li></ul><p>p</p><ul><li>r</li></ul>`,
  'lists that start later': `<p>x</p><ol start='3' reversed><li value='7'>a</li><li>b</li></ol><menu><li>m</li></menu>`,
  'figures': `<figure><picture><img src='/a.png' alt='A'></picture><figcaption><span>Cap <a href='/x'>l</a></span></figcaption></figure><figure><img src='/b.png' alt=''><figcaption>  </figcaption></figure><figure><blockquote>q</blockquote><figcaption>who</figcaption></figure>`,
  'no-break spaces': `<div><span>a </span><span> b</span></div><p>a&nbsp;</p><p>&nbsp;</p><p> &nbsp; b</p>`,
  'text between blocks': `<section><h1>T</h1><time>1</time><p>x</p></section>text<div></div>more`,
  'marks without a Markdown form': `<p><cite>c</cite><dfn>d</dfn><abbr>a</abbr><var>v</var><samp>s</samp><ins>i</ins></p>`,
  'text after a heading': `<h2>a</h2>b<h3>c</h3><h3>d</h3>e`,
  'an open question': `<section><h2>Faq</h2><details open><summary><span>Q?</span><svg></svg></summary><div hidden='until-found'><div><p>A1</p><ul><li>x</li></ul></div></div></details></section>`,
  'code beside a word': `<p>K <code>a</code>b <kbd>c</kbd><code>d</code></p><p>K<code>a</code></p><p>K<b>a</b> K<sub>a</sub></p><ul><li>K<code>a</code>b</li><li><span>K</span> <code>a</code></li></ul>`,
  'marks beside a word': `<p>K<a href='/x'>a</a>K<img src='/a' alt='b'>K<q>a</q>K<s>a</s>K</p>`,
  'marks after a full stop': `<p><b>a.</b>b <i>c)</i>d <b>e.</b> f <b>g.</b><span>h</span> <b>x.</b><a href='/x'>y</a></p>`,
}
