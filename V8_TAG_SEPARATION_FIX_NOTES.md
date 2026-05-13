# V8 Tag Separation Fix

This patch fixes tag state handling:

- AI recommended tags are no longer appended into the正文 textarea.
- Selected tags are stored separately in `selectedTags` state, so editing正文 will not erase selected tags.
- Selected tags still display as red chips in the topic row.
- Selected tags are still shown in the phone preview as blue hashtag links.
- Compliance audit continues to ignore tags and only audits title +正文 content.

No UI redesign or compliance logic changes were made.
