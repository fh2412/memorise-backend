-- Reference data the app needs in production (NOT the dev data).
-- Run AFTER schema.sql. Values are copied from the dev dump.

INSERT INTO `season` (`season_id`, `name`, `icon_name`) VALUES
(1, 'Spring', 'mdi-flower'),
(2, 'Summer', 'mdi-weather-sunny'),
(3, 'Autumn', 'mdi-leaf'),
(4, 'Winter', 'mdi-snowflake');

INSERT INTO `weather` (`weather_id`, `name`, `icon_name`) VALUES
(1, 'Sunny', 'mdi-weather-sunny'),
(2, 'Partly Cloudy', 'mdi-weather-partly-cloudy'),
(3, 'Cloudy', 'mdi-weather-cloudy'),
(4, 'Rainy', 'mdi-weather-rainy'),
(5, 'Stormy', 'mdi-weather-lightning'),
(6, 'Snowy', 'mdi-weather-snowy'),
(7, 'Windy', 'mdi-weather-windy'),
(8, 'Foggy', 'mdi-weather-fog');

-- Placeholder rows the app depends on: new memories are created with activity_id = 1 and
-- location_id = 1 when none is chosen, and both columns have foreign keys.
-- Location first (activity references it). In dev, location 1 happened to be a real place
-- (Madeira); in prod it is a neutral 0/0 placeholder.
INSERT INTO `location` (`location_id`, `longitude`, `latitude`, `address`, `country`, `locality`, `alpha_2_codes`) VALUES
(1, 0.000000, 0.000000, NULL, NULL, NULL, NULL);

-- activity 1 had indoor_outdoor_flag = '' in dev: invalid for an ENUM in strict mode, so it is
-- 'Indoor' here (inactive, so it is not shown anywhere).
-- Activities 2 and 3 ('Party', 'Vacation') are inactive dev placeholders: delete them if unused.
INSERT INTO `activity`
  (`id`, `title`, `description`, `creator_id`, `active_flag`, `comercial_flag`, `group_size_min`,
   `indoor_outdoor_flag`, `prize`, `location_id`, `base_memory_id`, `title_image_url`, `website_url`, `group_size_max`)
VALUES
(1, 'Placeholder', '', '0', 0, 0, NULL, 'Indoor', NULL, NULL, NULL, NULL, NULL, 0),
(2, 'Party', 'lets celebrate!', '0', 0, 0, NULL, 'Indoor', NULL, NULL, NULL, NULL, NULL, 10),
(3, 'Vacation', 'well earned free time!', '0', 0, 0, NULL, 'Indoor', NULL, NULL, NULL, NULL, NULL, 10);
