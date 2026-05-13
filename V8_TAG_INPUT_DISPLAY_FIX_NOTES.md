# V8 Tag Input Display Fix

This patch keeps selected tags as independent publish metadata while also rendering them visually inside the left正文输入区域.

Changes:
- `TagAwareTextarea` now accepts `selectedTags`.
- Selected tags are displayed in blue inside the left input area after the body text.
- Tags are still not inserted into the actual textarea value, so editing the正文 will not erase selected tags.
- Compliance audit continues to ignore selected tags.
- Phone preview continues to show selected tags in blue.
