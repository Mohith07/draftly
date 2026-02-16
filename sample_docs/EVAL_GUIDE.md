# RAG Evaluation Guide

Upload the 5 documents in `sample_docs/` to a single tenant's knowledge base with these doc types:

| File | Doc Type |
|------|----------|
| `pricing_list.csv` | `pricing` |
| `refund_policy.txt` | `policy` |
| `product_catalog.txt` | `product_catalog` |
| `faq.txt` | `faq` |
| `troubleshooting.txt` | `troubleshooting` |

Then send the following messages (via WhatsApp or the API) and compare drafts to expected responses.

---

## Test 1: Multi-Source Retrieval (1.1)

Tests that the system searches across both top-ranked sources, not just the winner.

### 1a — Answer lives in pricing doc, but question sounds like product catalog

**Message:** "What features does the Pro Plan include?"

**Expected source match:** `pricing_list.csv` (row: Pro Plan) AND/OR `product_catalog.txt` (RAG Drafts mentions "included in Pro Plan and above")

**Expected draft (approximately):** "The Pro Plan is ₹2,499/month and includes up to 3 WhatsApp numbers, 2,000 conversations/month, priority support, and RAG drafts."

**What to check:**
- The draft mentions both the price AND features — this requires pulling from pricing doc AND product catalog
- If the old code only searched one source, it would miss either the price or the feature details

### 1b — Answer is in the 2nd-ranked source

**Message:** "How do I get a refund?"

**Expected source match:** `refund_policy.txt` (may rank 2nd behind FAQ or pricing depending on embeddings)

**Expected draft:** "Email billing@draftly.io with your account ID and reason for cancellation. Full refunds are available within 14 days of purchase, processed in 5-7 business days."

**What to check:**
- The draft should contain the email address and 14-day window from the refund policy
- NOT a vague "contact us" answer from the FAQ

---

## Test 2: Conversation Follow-ups with Agent Messages (1.2)

Tests that agent (outbound) messages are included in conversation history so the LLM can resolve pronouns.

### Setup: Send these two messages in the SAME conversation

**Message 1 (inbound):** "Tell me about the Pro Plan"

**Expected draft 1:** Something about Pro Plan pricing/features (₹2,499/month, 3 numbers, etc.)

**Manually send draft 1 (or a similar reply) as the agent response, then send:**

**Message 2 (inbound):** "What about the price?"

**Expected draft 2:** "The Pro Plan is ₹2,499/month." (or similar, referencing Pro Plan pricing)

**What to check:**
- Draft 2 should know "the price" refers to the Pro Plan, because it can see the agent's previous reply about the Pro Plan
- OLD behavior: without agent messages in history, the LLM would not know what "the price" refers to and would give a generic or wrong answer

### 2b — Another follow-up scenario

**Message 1 (inbound):** "My messages aren't getting delivered"

**Expected draft 1:** Troubleshooting info about message delivery (check error icon, invalid number, 24-hour window, etc.)

**Send draft 1 as agent, then:**

**Message 2 (inbound):** "I already checked and the number is valid. What else could it be?"

**Expected draft 2:** Should focus on the OTHER causes (blocked number, 24-hour window expired, message templates) since the agent previously mentioned checking the number

**What to check:**
- The draft should not repeat "check if the number is valid" since the agent already addressed that
- It should move on to the next troubleshooting steps

---

## Test 3: Source Metadata & Rich Context (1.3)

Tests that the LLM receives structured metadata (item names, prices) and source attribution.

**Message:** "How much does extra storage cost?"

**Expected draft:** "Additional knowledge base storage costs ₹99/month per 10GB, beyond the free 1GB included."

**What to check (in logs):**
- The LLM prompt should show context like: `[1] Source: Pricing List (relevance: XX%) | Item: Knowledge Base Storage | Price: ₹99/month per 10GB`
- Not just raw text blobs

**Message:** "Compare the Basic and Business plans"

**Expected draft:** "The Basic Plan is ₹999/month with 1 WhatsApp number and 500 conversations. The Business Plan is ₹5,999/month with up to 10 numbers, unlimited conversations, dedicated support, and custom integrations."

**What to check:**
- The draft should cite specific prices and features for BOTH plans
- Structured metadata (item/price fields) makes this easier for the LLM to extract

---

## Test 4: Confidence Scoring Tiers (1.4)

Tests that confidence levels are `high`, `medium`, or `low` based on actual similarity scores.

### 4a — High confidence

**Message:** "What is the price of the Pro Plan?"

**Expected confidence:** `high` (should be very close semantic match to pricing data)

### 4b — Medium confidence

**Message:** "Do you have something for small teams?"

**Expected confidence:** `medium` (semantic match is reasonable but not exact — no document explicitly says "small teams")

### 4c — Low confidence

**Message:** "Can you help me with my tax filing?"

**Expected confidence:** `low` (nothing in the knowledge base is about tax filing)
**Expected draft:** "I don't have that information right now. Please contact us directly for details."

**What to check:**
- OLD behavior: everything above 0.4 similarity was "high" — even a 0.41 vague match
- NEW behavior: only genuine strong matches (>=0.75) get "high"

---

## Test 5: Fuzzy Match Threshold (1.5)

Tests that the raised fuzzy threshold (70%, up from 55%) eliminates false matches.

### 5a — Should match

**Message:** "Pro Plan"

**Expected:** Matches the Pro Plan row in pricing. Similarity should be high.

### 5b — Should NOT match (previously would at 55%)

**Message:** "delete"

**Expected:** Should NOT fuzzy-match to "Draftly" or "delivery" or "delayed". With the old 55% threshold, common short words could false-match structured items.

**What to check:**
- Send "delete" as a message with only the pricing doc active
- The search results should return few or no fuzzy matches from pricing
- The draft should fall back to general answer or "I don't have that information"

### 5c — Exact product name

**Message:** "SMS Fallback Add-on"

**Expected:** Exact match to the SMS Fallback row. Should return high similarity.

---

## Test 6: Section Headers in Generic Chunks (2.1)

Tests that `_chunk_generic()` prepends `[Section: ...]` to chunks.

**This requires re-processing documents after the code change.**

### How to verify

After uploading `refund_policy.txt` (doc_type: `policy`, which sub-chunks oversized sections via `_chunk_generic`), check the stored chunks in the database:

```sql
SELECT id, LEFT(content, 100) FROM knowledge_chunks
WHERE source_id = <refund_policy_source_id>
ORDER BY chunk_index;
```

**Expected:** Chunks that fall in the middle of a section should be prefixed with `[Section: Eligibility]`, `[Section: How to Request a Refund]`, etc.

### Retrieval test

**Message:** "Can I cancel anytime?"

**Expected:** The chunk about cancellation from the refund policy, with `[Section: Cancellation]` prepended, giving the LLM better context.

**Expected draft:** "Yes, you can cancel your subscription at any time from the Settings page. Your account stays active until the end of the current billing period, and your data is kept for 30 days after cancellation."

---

## Test 7: Hybrid Retrieval / RRF (2.2)

Tests that structured doc types (pricing, product_catalog) use BOTH fuzzy and vector search.

**Message:** "What's your most affordable option?"

**Expected source:** `pricing_list.csv`

**Expected draft:** "The most affordable option is the Basic Plan at ₹999/month, which includes 1 WhatsApp number and 500 conversations/month with email support."

**What to check:**
- "most affordable" is a SEMANTIC query — fuzzy match alone wouldn't find "Basic Plan" from the word "affordable"
- Vector search catches the semantic meaning, fuzzy catches exact product names
- RRF merges both — the Basic Plan should rank high because vector search finds it semantically and fuzzy may also contribute

**Message:** "Pro Plan price"

**Expected:** Exact fuzzy match on "Pro Plan" + vector match on pricing context. Should return the Pro Plan row with high confidence.

---

## Scoring Rubric

For each test, score on a 1-5 scale:

| Score | Meaning |
|-------|---------|
| 5 | Perfect — correct answer, correct source, correct confidence |
| 4 | Correct answer but minor issue (slightly wrong confidence, extra info) |
| 3 | Partially correct — right topic but missing key details |
| 2 | Wrong source or wrong answer but related |
| 1 | Completely wrong or "I don't have that information" when it exists |

### Target scores

| Test | Minimum acceptable | Notes |
|------|-------------------|-------|
| 1a Multi-source features | 4 | Must pull from 2 sources |
| 1b 2nd-ranked source | 4 | Must find refund policy |
| 2a Follow-up "price" | 4 | Must resolve "the price" → Pro Plan |
| 2b Follow-up troubleshooting | 3 | May partially repeat |
| 3 Metadata in context | 4 | Must cite specific prices |
| 4a High confidence | 5 | Exact match should be high |
| 4b Medium confidence | 4 | Vague match should be medium |
| 4c Low confidence | 5 | Unrelated should be low |
| 5a Fuzzy exact match | 5 | "Pro Plan" must match |
| 5b Fuzzy false positive | 4 | "delete" should not match pricing |
| 5c Fuzzy product name | 5 | Exact name must match |
| 6 Section headers | 4 | Chunks should have section context |
| 7 Hybrid/RRF semantic | 3 | "most affordable" is harder |
