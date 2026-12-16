# Category rules

Summary: Write rules so that imported statement lines are given the right category from the text in their description.
Where: Finances › Category rules

## What it does
**Category rules** teach the import which category a line belongs to. Each rule says what text to look for and which category to give. For example, a rule for the name of your usual fish shop can put its payments in the right category every time.

A line takes the category of the first rule that matches. Rules with a higher priority are tried first; among equal priorities, the older rule wins.

## How to use it
1. Press **Finances** in the sidebar, then **Category rules**.
2. Press **Add rule**.
3. Enter the **Text to match**.
4. Choose how to **Match** it: **Contains**, **Starts with** or **Pattern (advanced)**.
5. Choose the **Category**.
6. Under **Applies to**, choose **Any**, **Money out** or **Money in**.
7. Set a **Priority** if this rule should be tried before others.
8. Press **Save**.

To change a rule, press **Edit**. To remove one, press **Delete** and confirm.

## Tips
- Matching ignores capital letters.
- Keep the text short and distinctive, such as the shop name without a reference number.
- Give a narrow rule a higher priority than a broad one that could also match.
- **Pattern (advanced)** is for people who know regular expressions. An invalid pattern cannot be saved.
- Rules fill in categories on the import screen, where you can still change any line before saving.
- Both a text and a category are needed before a rule can be saved.

Related: FIN-02, FIN-04
