USE hotel_manager;
ALTER TABLE rooms ADD COLUMN images TEXT NULL COMMENT 'JSON array of image paths';

