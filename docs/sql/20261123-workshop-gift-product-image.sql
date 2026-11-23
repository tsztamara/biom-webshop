-- BIOM: a workshop-ajandekkartyak kepmezojenek potlasa.
-- A phpMyAdminban elobb valaszd ki a webshop adatbazisat.
-- Csak egy hianyzo, uresen is hagyhato oszlopot ad hozza.
-- Meglevo termeket, arat, rendelest vagy ajandekkartyat nem modosit.
-- Ismetelt futtatasnal a mar letezo oszlopot valtozatlanul hagyja.

SET @biom_gift_image_sql = CASE
  WHEN DATABASE() IS NULL THEN
    'SELECT ''Elobb valaszd ki a webshop adatbazisat.'' AS eredmeny'
  WHEN NOT EXISTS (
    SELECT 1 FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'WorkshopGiftProduct'
  ) THEN
    'SELECT ''Ebben az adatbazisban nincs WorkshopGiftProduct tabla. Ellenorizd a kivalasztott adatbazist.'' AS eredmeny'
  WHEN EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'WorkshopGiftProduct'
      AND COLUMN_NAME = 'imageUrl'
  ) THEN
    'SELECT ''Az imageUrl oszlop mar letezik; nem tortent modositas.'' AS eredmeny'
  ELSE
    'ALTER TABLE `WorkshopGiftProduct` ADD COLUMN `imageUrl` TEXT NULL'
END;

PREPARE biom_gift_image_repair FROM @biom_gift_image_sql;
EXECUTE biom_gift_image_repair;
DEALLOCATE PREPARE biom_gift_image_repair;

-- Sikeres javitasnal: imageUrl | text | YES
SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'WorkshopGiftProduct'
  AND COLUMN_NAME = 'imageUrl';
