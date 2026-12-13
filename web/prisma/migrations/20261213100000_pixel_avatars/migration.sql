-- The profile allow-list moved from six emoji animals to the two pixel-art
-- characters ("boy", "girl"). Normalize every legacy row before tightening the
-- default so existing accounts keep a renderable avatar.

UPDATE "User"
SET "avatar" = 'boy'
WHERE "avatar" NOT IN ('boy', 'girl');

ALTER TABLE "User" ALTER COLUMN "avatar" SET DEFAULT 'boy';
