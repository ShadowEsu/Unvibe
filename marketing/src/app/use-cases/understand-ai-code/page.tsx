import type { Metadata } from "next";
import Link from "next/link";
import { ExplainDownload } from "@/components/paper/ExplainParts";
import { UseCaseHead, UseCaseMore, UseCaseSample } from "@/components/paper/UseCaseParts";
import { pageMetadata } from "@/lib/pageMeta";
import { SHORTCUTS } from "@/lib/shortcuts";
import { findUseCase, pathForUseCase } from "@/lib/useCases";
import { explainMono } from "../../explain/mono";
import "../../explain/explain.css";
import "../../code-explainer.css";

const page = findUseCase("understand-ai-code");

export const metadata: Metadata = pageMetadata({ path: pathForUseCase(page), title: page.title, description: page.description });

/** Hand-written for this page, the kind of function a chat gives for "total a cart with discount codes". Every output
 *  below is from running it with Python 3.14.7 (29 Nov), in boss-handoff/agents/unvibe-content/guide/case/: the 2 files
 *  shown are run-files.sh and run-files.out (in a folder mounted at /home/dev/shop); steps 5 and 6 are run.sh and run.out. */
const CART = `def apply_discount(cart, code):
    codes = {"SAVE10": 0.10, "HALF": 0.50}
    total = sum(item["price"] * item["qty"] for item in cart)
    if code in codes:
        total = total - total * codes[code]
    return round(total, 2)`;

/** shop/try_cart.py and shop/try_users.py byte for byte, then their output from run-files.out. */
const TRY_CART = `from cart import apply_discount

cart = [{"price": 12.50, "qty": 2}, {"price": 5.00, "qty": 1}]
print(apply_discount(cart, "SAVE10"))`;

const TRY_CART_OUT = `$ python3 try_cart.py
27.0`;

const TRY_USERS = `from cart import apply_discount

cart = [{"price": 12.50, "qty": 2}, {"price": 5.00, "qty": 1}]
print(apply_discount(cart, "save10"))
print(apply_discount(cart, "SAVE10 "))
print("12.50" * 2)
print(apply_discount([{"price": 2.675, "qty": 1}], ""))
print(apply_discount([{"price": "12.50", "qty": 2}, {"price": 5.00, "qty": 1}], "SAVE10"))`;

const TRY_USERS_OUT = `$ python3 try_users.py
30.0
30.0
12.5012.50
2.67
Traceback (most recent call last):
  File "/home/dev/shop/try_users.py", line 8, in <module>
    print(apply_discount([{"price": "12.50", "qty": 2}, {"price": 5.00, "qty": 1}], "SAVE10"))
          ~~~~~~~~~~~~~~^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File "/home/dev/shop/cart.py", line 3, in apply_discount
    total = sum(item["price"] * item["qty"] for item in cart)
TypeError: unsupported operand type(s) for +: 'int' and 'str'`;

/**
 * Search intent: "how to understand code written by ai", "understand code AI wrote" (sol-seo rank audit 1129, fix 5).
 * The steps are the ones the ranking guides and Google's overview give (one sentence, run it, trace one flow, a failure
 * path, check the explanation against a run); Unvibe is one of the ways to ask in step 5, not the subject.
 */
export default function UnderstandAiCodePage() {
  return (
    <article className={`explain-page explain-page--uc ${explainMono.variable}`}>
      <UseCaseHead useCase={page} heading="How to understand code your AI wrote">
        <p>
          Don&apos;t read it top to bottom. Say in one sentence what it should do, run it once, follow one input to its
          output, then give it the inputs real users will send. Check every explanation, the AI&apos;s included, against
          what the code did when you ran it. Below, each step on one short function, with the real output of every run.
        </p>
      </UseCaseHead>

      <section className="explain-card" aria-labelledby="guide-code">
        <h2 id="guide-code">The code</h2>
        <p>
          Say you asked an AI for a function that totals a shopping cart and applies a discount code. This one is a
          sample written by hand for this page, the kind of answer a chat gives for that request. It is not a recorded
          AI answer. Every output below is from running it with Python 3.14:
        </p>
        <UseCaseSample file="cart.py" code={CART} />
      </section>

      <section className="explain-card" aria-labelledby="guide-steps">
        <h2 id="guide-steps">Six steps</h2>

        <h3 className="explain-faq__q">1. Say what it should do, in one sentence</h3>
        <p>
          <code>apply_discount</code> takes a cart and a discount code and returns the total after the discount,
          rounded to cents. Writing the sentence makes you name the inputs (a list of items with a price and a quantity,
          and some text) and the output (a number). If you can&apos;t write it, the part you can&apos;t name is the part
          to ask about first.
        </p>

        <h3 className="explain-faq__q">2. Run it once on an ordinary input</h3>
        <p>
          2 items at 12.50 and 1 at 5.00 make 30.00, and <code>SAVE10</code> takes 10% off:
        </p>
        <UseCaseSample file="try_cart.py" code={TRY_CART} />
        <UseCaseSample file="Terminal" code={TRY_CART_OUT} label="Terminal output of try_cart.py, scrolls sideways" />
        <p>
          27.0 is right. It also shows something the sentence didn&apos;t: <code>round</code> returns a number, so the
          result prints as 27.0, not 27.00. Showing it as money is left to whatever calls it.
        </p>

        <h3 className="explain-faq__q">3. Follow one input from start to finish</h3>
        <p>
          Follow the code. <code>if code in codes</code> looks it up in the dictionary exactly as it was typed. If it
          is there, the next line takes that share off the total. If it isn&apos;t, nothing happens: no error, no
          message, the full price.
        </p>

        <h3 className="explain-faq__q">4. Give it what real users send</h3>
        <p>
          People type codes in lowercase and paste them with a space, and forms send numbers as text. This file tries
          each of those:
        </p>
        <UseCaseSample file="try_users.py" code={TRY_USERS} />
        <UseCaseSample file="Terminal" code={TRY_USERS_OUT} label="Terminal output of try_users.py, scrolls sideways" />
        <ul className="explain-notes">
          <li>
            <code>save10</code> and <code>SAVE10 </code> with a trailing space both came to 30.0: no discount and no
            error, which is the line from step 3 doing exactly what it says.
          </li>
          <li>
            A price of <code>&quot;12.50&quot;</code> stopped it with a <code>TypeError</code> on line 3. Multiplying
            text by 2 repeats it, <code>12.5012.50</code>, and <code>sum</code> can&apos;t add text to a
            number.
          </li>
          <li>
            2.675 came back as 2.67, not 2.68. A float can&apos;t hold 2.675 exactly, so keep money in whole cents or
            use Python&apos;s <code>Decimal</code>.
          </li>
        </ul>

        <h3 className="explain-faq__q">5. Ask why, then check the answer against a run</h3>
        <p>
          Ask the AI that wrote it why <code>save10</code> gets no discount, or select the code in any app and press{" "}
          {SHORTCUTS.mac.anywhere} ({SHORTCUTS.windows.anywhere} on Windows) to have Unvibe explain it beside your
          editor at the depth you pick. You can also paste it into the{" "}
          <Link className="paper-text-link" href="/explain">free code explainer</Link>. Whichever you ask, an
          explanation is a claim about the code: when it says something will work, run it. Here, with the discount code
          tidied first, <code>&quot;save10 &quot;.strip().upper()</code>, the same cart came to 27.0.
        </p>

        <h3 className="explain-faq__q">6. Predict before you run</h3>
        <p>
          Close the chat and say what one change will do before you try it. <code>HALF</code> takes 50% off, so the same cart should
          come to 15.0. It did. When your guesses keep matching the runs, you understand the code; when one doesn&apos;t,
          that line is the next thing to read.
        </p>
      </section>

      <ExplainDownload />

      <UseCaseMore current={page} />
    </article>
  );
}
