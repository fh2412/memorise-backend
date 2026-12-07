-- phpMyAdmin SQL Dump
-- version 5.1.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Erstellungszeit: 05. Dez 2026 um 13:19
-- Server-Version: 10.4.22-MariaDB
-- PHP-Version: 8.0.15

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";

SELECT DATABASE memory_gc_db;
/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Datenbank: `memorise_gc_db`
--

-- --------------------------------------------------------

-- Tabellenstruktur für Tabelle `activity`
--

CREATE TABLE `activity` (
  `id` int NOT NULL,
  `title` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `creator_id` varchar(255) NOT NULL,
  `creation_date` timestamp NOT NULL DEFAULT current_timestamp(),
  `active_flag` tinyint(1) DEFAULT 1,
  `comercial_flag` tinyint(1) DEFAULT 0,
  `group_size_min` int DEFAULT NULL,
  `indoor_outdoor_flag` enum('Indoor','Outdoor') NOT NULL,
  `prize` decimal(10,2) DEFAULT NULL,
  `location_id` int DEFAULT NULL,
  `base_memory_id` int DEFAULT NULL,
  `title_image_url` varchar(500) DEFAULT NULL,
  `website_url` varchar(500) DEFAULT NULL,
  `group_size_max` int NOT NULL DEFAULT 10
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `activity`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `category`
--

CREATE TABLE `category` (
  `category_id` int NOT NULL,
  `name` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `color` char(7) NOT NULL CHECK (`color` regexp '^#[0-9A-Fa-f]{6}$')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `companies`
--

CREATE TABLE `companies` (
  `id` int NOT NULL,
  `name` varchar(255) NOT NULL,
  `phone` varchar(20) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  `website` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `owner_id` int DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `company_codes`
--

CREATE TABLE `company_codes` (
  `id` int NOT NULL,
  `code` varchar(36) NOT NULL,
  `company_id` int NOT NULL,
  `is_used` tinyint(1) DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `favourite_memories`
--

CREATE TABLE `favourite_memories` (
  `id` int NOT NULL,
  `user_id` varchar(255) NOT NULL,
  `memory_id` int NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `favourite_memories`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `friendships`
--

CREATE TABLE `friendships` (
  `user_id1` varchar(255) NOT NULL,
  `user_id2` varchar(255) NOT NULL,
  `status` enum('pending','accepted','rejected') DEFAULT 'pending'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `friendships`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `has_season`
--

CREATE TABLE `has_season` (
  `activity_id` int NOT NULL,
  `season_id` int NOT NULL,
  `timestamp` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `has_season`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `has_tags`
--

CREATE TABLE `has_tags` (
  `activity_id` int NOT NULL,
  `tag_id` int NOT NULL,
  `timestamp` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `has_weather`
--

CREATE TABLE `has_weather` (
  `activity_id` int NOT NULL,
  `weather_id` int NOT NULL,
  `timestamp` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `has_weather`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `is_bookmarked`
--

CREATE TABLE `is_bookmarked` (
  `activity_id` int NOT NULL,
  `user_id` varchar(255) NOT NULL,
  `bookmarked_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `is_bookmarked`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `link_previews`
--

CREATE TABLE `link_previews` (
  `url_hash` char(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `url` varchar(2048) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('ok','failed') COLLATE utf8mb4_unicode_ci NOT NULL,
  `error_code` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `final_url` varchar(2048) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `title` varchar(300) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `description` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `image_url` varchar(2048) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `site_name` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `price_cents` int UNSIGNED DEFAULT NULL,
  `price_currency` char(3) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fetched_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Daten für Tabelle `link_previews`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `location`
--

CREATE TABLE `location` (
  `location_id` int NOT NULL,
  `longitude` decimal(10,6) NOT NULL,
  `latitude` decimal(10,6) NOT NULL,
  `address` text DEFAULT NULL,
  `country` varchar(255) DEFAULT NULL,
  `locality` varchar(255) DEFAULT NULL,
  `alpha_2_codes` varchar(2) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `location`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `memories`
--

CREATE TABLE `memories` (
  `memory_id` int NOT NULL,
  `title` varchar(255) DEFAULT NULL,
  `text` text DEFAULT NULL,
  `memory_date` varchar(255) DEFAULT NULL,
  `memory_end_date` varchar(255) DEFAULT NULL,
  `title_pic` varchar(255) DEFAULT NULL,
  `title_pic_thumb` varchar(2048) DEFAULT NULL,
  `picture_count` int DEFAULT 0,
  `user_id` varchar(255) NOT NULL,
  `activity_id` int DEFAULT NULL,
  `location_id` int DEFAULT NULL,
  `share_token` varchar(255) DEFAULT NULL,
  `create_request_id` char(36) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `memories`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `memory_invites`
--

CREATE TABLE `memory_invites` (
  `invite_id` bigint NOT NULL,
  `memory_id` int NOT NULL,
  `invite_token` varchar(255) NOT NULL,
  `created_by` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `expires_at` timestamp NULL DEFAULT NULL,
  `max_uses` int DEFAULT NULL,
  `current_uses` int DEFAULT 0,
  `is_active` tinyint(1) DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `memory_photos`
--

CREATE TABLE `memory_photos` (
  `photo_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `memory_id` int NOT NULL,
  `client_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `upload_session_id` char(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `uploaded_by` varchar(128) COLLATE utf8mb4_unicode_ci NOT NULL,
  `storage_path` varchar(512) COLLATE utf8mb4_unicode_ci NOT NULL,
  `download_url` varchar(2048) COLLATE utf8mb4_unicode_ci NOT NULL,
  `size_bytes` bigint UNSIGNED NOT NULL,
  `thumb_path` varchar(512) COLLATE utf8mb4_unicode_ci NOT NULL,
  `thumb_url` varchar(2048) COLLATE utf8mb4_unicode_ci NOT NULL,
  `thumb_size_bytes` bigint UNSIGNED NOT NULL,
  `width` int UNSIGNED NOT NULL,
  `height` int UNSIGNED NOT NULL,
  `mime_type` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `original_file_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `taken_at` datetime DEFAULT NULL,
  `lat` decimal(9,6) DEFAULT NULL,
  `lng` decimal(9,6) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Daten für Tabelle `memory_photos`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `payments`
--

CREATE TABLE `payments` (
  `payment_id` int NOT NULL,
  `subscription_id` int NOT NULL,
  `user_id` varchar(255) NOT NULL,
  `paddle_order_id` varchar(255) DEFAULT NULL,
  `paddle_payment_id` varchar(255) DEFAULT NULL,
  `paddle_receipt_url` text DEFAULT NULL,
  `amount` decimal(10,2) NOT NULL,
  `currency` varchar(3) NOT NULL DEFAULT 'USD',
  `status` enum('pending','completed','failed','refunded','disputed') NOT NULL,
  `payment_method` varchar(50) DEFAULT NULL,
  `paddle_fee` decimal(10,2) DEFAULT NULL,
  `net_amount` decimal(10,2) DEFAULT NULL,
  `billing_period_start` date DEFAULT NULL,
  `billing_period_end` date DEFAULT NULL,
  `failure_reason` text DEFAULT NULL,
  `paid_at` timestamp NULL DEFAULT NULL,
  `refunded_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `placeholders`
--

CREATE TABLE `placeholders` (
  `id` char(36) NOT NULL DEFAULT (uuid()),
  `created_by` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `invite_token` varchar(64) NOT NULL,
  `claimed_by_user_id` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `placeholders`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `placeholder_has_memory`
--

CREATE TABLE `placeholder_has_memory` (
  `placeholder_id` char(36) NOT NULL,
  `memory_id` int NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `placeholder_has_memory`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `plan_availability`
--

CREATE TABLE `plan_availability` (
  `memory_id` int NOT NULL,
  `user_id` varchar(255) NOT NULL,
  `day` date NOT NULL,
  `state` enum('yes','maybe') NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `plan_availability`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `plan_availability_responses`
--

CREATE TABLE `plan_availability_responses` (
  `memory_id` int NOT NULL,
  `user_id` varchar(255) NOT NULL,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `plan_availability_responses`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `plan_bookings`
--

CREATE TABLE `plan_bookings` (
  `item_id` int UNSIGNED NOT NULL,
  `kind` enum('stay','transport','activity') COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('option','booked','cancelled') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'option',
  `provider` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `confirmation_code` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `starts_at` datetime DEFAULT NULL,
  `start_tz` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `ends_at` datetime DEFAULT NULL,
  `end_tz` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `starts_at_utc` datetime DEFAULT NULL,
  `ends_at_utc` datetime DEFAULT NULL,
  `transport_mode` enum('flight','train','bus','car','ferry','other') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `origin` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `destination_label` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `carrier` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `transport_number` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `address` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `latitude` decimal(9,6) DEFAULT NULL,
  `longitude` decimal(9,6) DEFAULT NULL,
  `city` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `country` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `country_code` char(2) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `price_cents` int UNSIGNED DEFAULT NULL,
  `currency` char(3) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'EUR',
  `paid_by` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `source_poll_id` int UNSIGNED DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Daten für Tabelle `plan_bookings`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `plan_currency`
--

CREATE TABLE `plan_currency` (
  `memory_id` int NOT NULL,
  `base_currency` char(3) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'EUR',
  `updated_by` varchar(128) COLLATE utf8mb4_unicode_ci NOT NULL,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `plan_currency_rates`
--

CREATE TABLE `plan_currency_rates` (
  `memory_id` int NOT NULL,
  `currency` char(3) COLLATE utf8mb4_unicode_ci NOT NULL,
  `rate` decimal(18,8) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `plan_date_finder`
--

CREATE TABLE `plan_date_finder` (
  `memory_id` int NOT NULL,
  `range_start` date NOT NULL,
  `range_end` date NOT NULL,
  `min_days` tinyint UNSIGNED NOT NULL DEFAULT 2,
  `max_days` tinyint UNSIGNED NOT NULL DEFAULT 7,
  `updated_by` varchar(128) COLLATE utf8mb4_unicode_ci NOT NULL,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Daten für Tabelle `plan_date_finder`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `plan_destination`
--

CREATE TABLE `plan_destination` (
  `memory_id` int NOT NULL,
  `label` varchar(200) NOT NULL,
  `source_poll_id` int UNSIGNED DEFAULT NULL,
  `set_by` varchar(128) NOT NULL,
  `set_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `plan_destination`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `plan_events`
--

CREATE TABLE `plan_events` (
  `event_id` int UNSIGNED NOT NULL,
  `memory_id` int NOT NULL,
  `user_id` varchar(128) COLLATE utf8mb4_unicode_ci NOT NULL,
  `target_user_id` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `action` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `item_id` int UNSIGNED DEFAULT NULL,
  `item_title` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Daten für Tabelle `plan_events`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `plan_expenses`
--

CREATE TABLE `plan_expenses` (
  `expense_id` int UNSIGNED NOT NULL,
  `memory_id` int NOT NULL,
  `title` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `category` enum('food','transport','stay','activity','other') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'other',
  `amount_cents` int UNSIGNED NOT NULL,
  `currency` char(3) COLLATE utf8mb4_unicode_ci NOT NULL,
  `paid_by_type` enum('user','placeholder') COLLATE utf8mb4_unicode_ci NOT NULL,
  `paid_by_id` varchar(128) COLLATE utf8mb4_unicode_ci NOT NULL,
  `spent_on` date NOT NULL,
  `split_mode` enum('equal','custom') COLLATE utf8mb4_unicode_ci NOT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `source_booking_id` int UNSIGNED DEFAULT NULL,
  `created_by` varchar(128) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `plan_expense_shares`
--

CREATE TABLE `plan_expense_shares` (
  `expense_id` int UNSIGNED NOT NULL,
  `participant_type` enum('user','placeholder') COLLATE utf8mb4_unicode_ci NOT NULL,
  `participant_id` varchar(128) COLLATE utf8mb4_unicode_ci NOT NULL,
  `share_cents` int UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `plan_items`
--

CREATE TABLE `plan_items` (
  `item_id` int UNSIGNED NOT NULL,
  `memory_id` int NOT NULL,
  `type` enum('note','idea','todo','link','poll','booking') COLLATE utf8mb4_unicode_ci NOT NULL,
  `category` enum('dates','destination','stay','transport','activity','other') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'other',
  `status` enum('open','decided','done','dismissed') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'open',
  `title` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payload` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`payload`)),
  `due_date` date DEFAULT NULL,
  `board_x` int NOT NULL DEFAULT 40,
  `board_y` int NOT NULL DEFAULT 40,
  `color` varchar(16) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_by` varchar(128) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Daten für Tabelle `plan_items`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `plan_item_assignees`
--

CREATE TABLE `plan_item_assignees` (
  `item_id` int UNSIGNED NOT NULL,
  `user_id` varchar(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `plan_item_assignees`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `plan_item_comments`
--

CREATE TABLE `plan_item_comments` (
  `comment_id` int UNSIGNED NOT NULL,
  `item_id` int UNSIGNED NOT NULL,
  `user_id` varchar(128) COLLATE utf8mb4_unicode_ci NOT NULL,
  `body` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `edited_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Daten für Tabelle `plan_item_comments`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `plan_item_reactions`
--

CREATE TABLE `plan_item_reactions` (
  `item_id` int UNSIGNED NOT NULL,
  `user_id` varchar(255) NOT NULL,
  `reaction` enum('thumbs_up','heart','laugh','wow','party','thumbs_down') NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `plan_item_reactions`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `plan_milestones`
--

CREATE TABLE `plan_milestones` (
  `memory_id` int NOT NULL,
  `milestone` enum('destination','stay','transport') COLLATE utf8mb4_unicode_ci NOT NULL,
  `state` enum('done','skipped') COLLATE utf8mb4_unicode_ci NOT NULL,
  `updated_by` varchar(128) COLLATE utf8mb4_unicode_ci NOT NULL,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Daten für Tabelle `plan_milestones`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `plan_polls`
--

CREATE TABLE `plan_polls` (
  `item_id` int UNSIGNED NOT NULL,
  `multiple` tinyint(1) NOT NULL DEFAULT 0,
  `max_choices` tinyint UNSIGNED DEFAULT NULL,
  `closes_at` datetime DEFAULT NULL,
  `allow_member_options` tinyint(1) NOT NULL DEFAULT 0,
  `hide_results` tinyint(1) NOT NULL DEFAULT 0,
  `decided_option_id` int UNSIGNED DEFAULT NULL,
  `decided_by` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `decided_at` datetime DEFAULT NULL,
  `source_item_id` int UNSIGNED DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Daten für Tabelle `plan_polls`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `plan_poll_options`
--

CREATE TABLE `plan_poll_options` (
  `option_id` int UNSIGNED NOT NULL,
  `item_id` int UNSIGNED NOT NULL,
  `label` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `sort_order` smallint UNSIGNED NOT NULL DEFAULT 0,
  `created_by` varchar(128) COLLATE utf8mb4_unicode_ci NOT NULL,
  `latitude` decimal(9,6) DEFAULT NULL,
  `longitude` decimal(9,6) DEFAULT NULL,
  `city` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `country` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `country_code` char(2) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Daten für Tabelle `plan_poll_options`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `plan_poll_votes`
--

CREATE TABLE `plan_poll_votes` (
  `option_id` int UNSIGNED NOT NULL,
  `user_id` varchar(255) NOT NULL,
  `item_id` int UNSIGNED NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `plan_poll_votes`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `season`
--

CREATE TABLE `season` (
  `season_id` int NOT NULL,
  `name` varchar(50) NOT NULL,
  `icon_name` varchar(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `season`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `subscriptions`
--

CREATE TABLE `subscriptions` (
  `subscription_id` int NOT NULL,
  `user_id` varchar(255) NOT NULL,
  `paddle_subscription_id` varchar(255) NOT NULL,
  `plan_id` int NOT NULL,
  `status` enum('active','trialing','past_due','paused','deleted','cancelled') NOT NULL,
  `paddle_status` varchar(50) DEFAULT NULL,
  `paddle_user_id` varchar(255) DEFAULT NULL,
  `paddle_email` varchar(255) DEFAULT NULL,
  `cancel_url` text DEFAULT NULL,
  `update_url` text DEFAULT NULL,
  `quantity` int NOT NULL DEFAULT 1,
  `currency` varchar(3) NOT NULL DEFAULT 'USD',
  `unit_price` decimal(10,2) DEFAULT NULL,
  `next_bill_date` date DEFAULT NULL,
  `last_payment_date` date DEFAULT NULL,
  `trial_ends_at` timestamp NULL DEFAULT NULL,
  `paused_at` timestamp NULL DEFAULT NULL,
  `cancelled_at` timestamp NULL DEFAULT NULL,
  `ends_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `subscriptions`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `subscription_history`
--

CREATE TABLE `subscription_history` (
  `history_id` int NOT NULL,
  `subscription_id` int NOT NULL,
  `user_id` varchar(255) NOT NULL,
  `event_type` enum('created','updated','cancelled','reactivated','paused','resumed','payment_succeeded','payment_failed','plan_changed') NOT NULL,
  `old_status` varchar(50) DEFAULT NULL,
  `new_status` varchar(50) DEFAULT NULL,
  `old_plan_id` int DEFAULT NULL,
  `new_plan_id` int DEFAULT NULL,
  `metadata` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`metadata`)),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `subscription_plans`
--

CREATE TABLE `subscription_plans` (
  `plan_id` int NOT NULL,
  `paddle_product_id` varchar(255) NOT NULL,
  `name` varchar(100) NOT NULL,
  `description` text DEFAULT NULL,
  `billing_cycle` enum('monthly','annual','lifetime') NOT NULL,
  `price` decimal(10,2) NOT NULL,
  `currency` varchar(3) NOT NULL DEFAULT 'USD',
  `storage_limit_gb` int DEFAULT NULL,
  `features` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`features`)),
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `subscription_plans`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `tag`
--

CREATE TABLE `tag` (
  `tag_id` int NOT NULL,
  `category_id` int NOT NULL,
  `name` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `icon_name` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `upload_sessions`
--

CREATE TABLE `upload_sessions` (
  `session_id` char(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `memory_id` int NOT NULL,
  `user_id` varchar(128) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('open','complete','expired') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'open',
  `expected_file_count` int UNSIGNED NOT NULL,
  `reserved_bytes` bigint UNSIGNED NOT NULL,
  `registered_files` int UNSIGNED NOT NULL DEFAULT 0,
  `registered_bytes` bigint UNSIGNED NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `expires_at` datetime NOT NULL,
  `completed_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Daten für Tabelle `upload_sessions`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `users`
--

CREATE TABLE `users` (
  `user_id` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `name` varchar(100) DEFAULT NULL,
  `dob` varchar(255) DEFAULT NULL,
  `gender` enum('Male','Female','Other') DEFAULT NULL,
  `location_id` int DEFAULT NULL,
  `bio` varchar(400) DEFAULT NULL,
  `profilepic` varchar(255) DEFAULT NULL,
  `profilepic_thumb` varchar(255) DEFAULT NULL,
  `username` varchar(50) DEFAULT NULL,
  `country` varchar(255) DEFAULT NULL,
  `country_cca2` varchar(2) NOT NULL,
  `company_id` int DEFAULT NULL,
  `instagram` varchar(255) DEFAULT NULL,
  `used_storage_space` bigint UNSIGNED DEFAULT NULL,
  `account_type` enum('FREE','PRO','UNLIMITED') NOT NULL DEFAULT 'FREE',
  `current_subscription_id` int DEFAULT NULL,
  `paddle_customer_id` varchar(255) DEFAULT NULL,
  `subscription_ends_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `users`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `user_has_memory`
--

CREATE TABLE `user_has_memory` (
  `user_id` varchar(255) NOT NULL,
  `memory_id` int NOT NULL,
  `status` enum('creator','friend') DEFAULT 'creator',
  `color` varchar(7) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `user_has_memory`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `weather`
--

CREATE TABLE `weather` (
  `weather_id` int NOT NULL,
  `name` varchar(50) NOT NULL,
  `icon_name` varchar(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Daten für Tabelle `weather`
--


-- --------------------------------------------------------

--
-- Tabellenstruktur für Tabelle `webhook_logs`
--

CREATE TABLE `webhook_logs` (
  `log_id` int NOT NULL,
  `paddle_alert_id` varchar(255) DEFAULT NULL,
  `alert_name` varchar(100) NOT NULL,
  `payload` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`payload`)),
  `signature_valid` tinyint(1) NOT NULL DEFAULT 0,
  `processed` tinyint(1) NOT NULL DEFAULT 0,
  `error_message` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Indizes der exportierten Tabellen
--

--
-- Indizes für die Tabelle `activity`
--
ALTER TABLE `activity`
  ADD PRIMARY KEY (`id`),
  ADD KEY `creator_id` (`creator_id`),
  ADD KEY `location_id` (`location_id`),
  ADD KEY `base_memory_id` (`base_memory_id`);

--
-- Indizes für die Tabelle `category`
--
ALTER TABLE `category`
  ADD PRIMARY KEY (`category_id`);

--
-- Indizes für die Tabelle `companies`
--
ALTER TABLE `companies`
  ADD PRIMARY KEY (`id`);

--
-- Indizes für die Tabelle `company_codes`
--
ALTER TABLE `company_codes`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `code` (`code`),
  ADD KEY `company_id` (`company_id`);

--
-- Indizes für die Tabelle `favourite_memories`
--
ALTER TABLE `favourite_memories`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_user` (`user_id`),
  ADD KEY `fk_memory` (`memory_id`);

--
-- Indizes für die Tabelle `friendships`
--
ALTER TABLE `friendships`
  ADD PRIMARY KEY (`user_id1`,`user_id2`),
  ADD KEY `user_id2` (`user_id2`);

--
-- Indizes für die Tabelle `has_season`
--
ALTER TABLE `has_season`
  ADD PRIMARY KEY (`activity_id`,`season_id`),
  ADD KEY `season_id` (`season_id`);

--
-- Indizes für die Tabelle `has_tags`
--
ALTER TABLE `has_tags`
  ADD PRIMARY KEY (`activity_id`,`tag_id`),
  ADD KEY `tag_id` (`tag_id`);

--
-- Indizes für die Tabelle `has_weather`
--
ALTER TABLE `has_weather`
  ADD PRIMARY KEY (`activity_id`,`weather_id`),
  ADD KEY `weather_id` (`weather_id`);

--
-- Indizes für die Tabelle `is_bookmarked`
--
ALTER TABLE `is_bookmarked`
  ADD PRIMARY KEY (`activity_id`,`user_id`),
  ADD KEY `fk_user_id` (`user_id`);

--
-- Indizes für die Tabelle `link_previews`
--
ALTER TABLE `link_previews`
  ADD PRIMARY KEY (`url_hash`);

--
-- Indizes für die Tabelle `location`
--
ALTER TABLE `location`
  ADD PRIMARY KEY (`location_id`);

--
-- Indizes für die Tabelle `memories`
--
ALTER TABLE `memories`
  ADD PRIMARY KEY (`memory_id`),
  ADD UNIQUE KEY `share_token` (`share_token`),
  ADD UNIQUE KEY `uq_memories_create_request` (`user_id`,`create_request_id`),
  ADD KEY `user_id` (`user_id`),
  ADD KEY `location_id` (`location_id`),
  ADD KEY `fk_activity` (`activity_id`),
  ADD KEY `idx_memories_share_token` (`share_token`);

--
-- Indizes für die Tabelle `memory_invites`
--
ALTER TABLE `memory_invites`
  ADD PRIMARY KEY (`invite_id`),
  ADD UNIQUE KEY `invite_token` (`invite_token`),
  ADD KEY `fk_memory_invites_memory` (`memory_id`),
  ADD KEY `fk_memory_invites_user` (`created_by`);

--
-- Indizes für die Tabelle `memory_photos`
--
ALTER TABLE `memory_photos`
  ADD PRIMARY KEY (`photo_id`),
  ADD UNIQUE KEY `uq_memory_photos_client` (`memory_id`,`client_id`),
  ADD UNIQUE KEY `uq_memory_photos_path` (`storage_path`),
  ADD KEY `idx_memory_photos_memory_taken` (`memory_id`,`taken_at`),
  ADD KEY `fk_memory_photos_session` (`upload_session_id`);

--
-- Indizes für die Tabelle `payments`
--
ALTER TABLE `payments`
  ADD PRIMARY KEY (`payment_id`),
  ADD KEY `idx_subscription_id` (`subscription_id`),
  ADD KEY `idx_user_id` (`user_id`),
  ADD KEY `idx_status` (`status`),
  ADD KEY `idx_paddle_order_id` (`paddle_order_id`),
  ADD KEY `idx_paid_at` (`paid_at`);

--
-- Indizes für die Tabelle `placeholders`
--
ALTER TABLE `placeholders`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_placeholders_created_by` (`created_by`),
  ADD KEY `fk_placeholders_claimed_by` (`claimed_by_user_id`);

--
-- Indizes für die Tabelle `placeholder_has_memory`
--
ALTER TABLE `placeholder_has_memory`
  ADD PRIMARY KEY (`placeholder_id`,`memory_id`),
  ADD KEY `fk_phm_memory` (`memory_id`);

--
-- Indizes für die Tabelle `plan_availability`
--
ALTER TABLE `plan_availability`
  ADD PRIMARY KEY (`memory_id`,`user_id`,`day`);

--
-- Indizes für die Tabelle `plan_availability_responses`
--
ALTER TABLE `plan_availability_responses`
  ADD PRIMARY KEY (`memory_id`,`user_id`),
  ADD KEY `idx_par_user` (`user_id`);

--
-- Indizes für die Tabelle `plan_bookings`
--
ALTER TABLE `plan_bookings`
  ADD PRIMARY KEY (`item_id`),
  ADD KEY `idx_pb_status` (`status`,`kind`);

--
-- Indizes für die Tabelle `plan_currency`
--
ALTER TABLE `plan_currency`
  ADD PRIMARY KEY (`memory_id`);

--
-- Indizes für die Tabelle `plan_currency_rates`
--
ALTER TABLE `plan_currency_rates`
  ADD PRIMARY KEY (`memory_id`,`currency`);

--
-- Indizes für die Tabelle `plan_date_finder`
--
ALTER TABLE `plan_date_finder`
  ADD PRIMARY KEY (`memory_id`);

--
-- Indizes für die Tabelle `plan_destination`
--
ALTER TABLE `plan_destination`
  ADD PRIMARY KEY (`memory_id`),
  ADD KEY `idx_pd_source_poll` (`source_poll_id`);

--
-- Indizes für die Tabelle `plan_events`
--
ALTER TABLE `plan_events`
  ADD PRIMARY KEY (`event_id`),
  ADD KEY `idx_plan_events_memory` (`memory_id`,`event_id`);

--
-- Indizes für die Tabelle `plan_expenses`
--
ALTER TABLE `plan_expenses`
  ADD PRIMARY KEY (`expense_id`),
  ADD UNIQUE KEY `uq_pe_booking` (`source_booking_id`),
  ADD KEY `idx_pe_memory` (`memory_id`,`spent_on`);

--
-- Indizes für die Tabelle `plan_expense_shares`
--
ALTER TABLE `plan_expense_shares`
  ADD PRIMARY KEY (`expense_id`,`participant_type`,`participant_id`);

--
-- Indizes für die Tabelle `plan_items`
--
ALTER TABLE `plan_items`
  ADD PRIMARY KEY (`item_id`),
  ADD KEY `idx_plan_items_memory` (`memory_id`,`status`);

--
-- Indizes für die Tabelle `plan_item_assignees`
--
ALTER TABLE `plan_item_assignees`
  ADD PRIMARY KEY (`item_id`,`user_id`),
  ADD KEY `idx_pia_user` (`user_id`);

--
-- Indizes für die Tabelle `plan_item_comments`
--
ALTER TABLE `plan_item_comments`
  ADD PRIMARY KEY (`comment_id`),
  ADD KEY `idx_pic_item` (`item_id`,`comment_id`);

--
-- Indizes für die Tabelle `plan_item_reactions`
--
ALTER TABLE `plan_item_reactions`
  ADD PRIMARY KEY (`item_id`,`user_id`,`reaction`),
  ADD KEY `fk_pir_user` (`user_id`);

--
-- Indizes für die Tabelle `plan_milestones`
--
ALTER TABLE `plan_milestones`
  ADD PRIMARY KEY (`memory_id`,`milestone`);

--
-- Indizes für die Tabelle `plan_polls`
--
ALTER TABLE `plan_polls`
  ADD PRIMARY KEY (`item_id`);

--
-- Indizes für die Tabelle `plan_poll_options`
--
ALTER TABLE `plan_poll_options`
  ADD PRIMARY KEY (`option_id`),
  ADD KEY `idx_ppo_item` (`item_id`,`sort_order`);

--
-- Indizes für die Tabelle `plan_poll_votes`
--
ALTER TABLE `plan_poll_votes`
  ADD PRIMARY KEY (`option_id`,`user_id`),
  ADD KEY `idx_ppv_item_user` (`item_id`,`user_id`),
  ADD KEY `fk_ppv_user` (`user_id`);

--
-- Indizes für die Tabelle `season`
--
ALTER TABLE `season`
  ADD PRIMARY KEY (`season_id`);

--
-- Indizes für die Tabelle `subscriptions`
--
ALTER TABLE `subscriptions`
  ADD PRIMARY KEY (`subscription_id`),
  ADD UNIQUE KEY `unique_paddle_subscription` (`paddle_subscription_id`),
  ADD KEY `idx_user_id` (`user_id`),
  ADD KEY `idx_plan_id` (`plan_id`),
  ADD KEY `idx_status` (`status`),
  ADD KEY `idx_next_bill_date` (`next_bill_date`);

--
-- Indizes für die Tabelle `subscription_history`
--
ALTER TABLE `subscription_history`
  ADD PRIMARY KEY (`history_id`),
  ADD KEY `idx_subscription_id` (`subscription_id`),
  ADD KEY `idx_user_id` (`user_id`),
  ADD KEY `idx_event_type` (`event_type`),
  ADD KEY `idx_created_at` (`created_at`);

--
-- Indizes für die Tabelle `subscription_plans`
--
ALTER TABLE `subscription_plans`
  ADD PRIMARY KEY (`plan_id`),
  ADD UNIQUE KEY `unique_paddle_product` (`paddle_product_id`),
  ADD KEY `idx_active` (`is_active`);

--
-- Indizes für die Tabelle `tag`
--
ALTER TABLE `tag`
  ADD PRIMARY KEY (`tag_id`),
  ADD KEY `category_id` (`category_id`);

--
-- Indizes für die Tabelle `upload_sessions`
--
ALTER TABLE `upload_sessions`
  ADD PRIMARY KEY (`session_id`),
  ADD KEY `idx_upload_sessions_user_active` (`user_id`,`status`,`expires_at`),
  ADD KEY `idx_upload_sessions_memory` (`memory_id`);

--
-- Indizes für die Tabelle `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`user_id`),
  ADD KEY `location_id` (`location_id`),
  ADD KEY `fk_company` (`company_id`),
  ADD KEY `idx_current_subscription` (`current_subscription_id`),
  ADD KEY `idx_paddle_customer` (`paddle_customer_id`);

--
-- Indizes für die Tabelle `user_has_memory`
--
ALTER TABLE `user_has_memory`
  ADD PRIMARY KEY (`user_id`,`memory_id`),
  ADD KEY `memory_id` (`memory_id`);

--
-- Indizes für die Tabelle `weather`
--
ALTER TABLE `weather`
  ADD PRIMARY KEY (`weather_id`);

--
-- Indizes für die Tabelle `webhook_logs`
--
ALTER TABLE `webhook_logs`
  ADD PRIMARY KEY (`log_id`),
  ADD KEY `idx_alert_name` (`alert_name`),
  ADD KEY `idx_processed` (`processed`),
  ADD KEY `idx_created_at` (`created_at`),
  ADD KEY `idx_paddle_alert_id` (`paddle_alert_id`);

--
-- AUTO_INCREMENT für exportierte Tabellen
--

--
-- AUTO_INCREMENT für Tabelle `activity`
--
ALTER TABLE `activity`
  MODIFY `id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `category`
--
ALTER TABLE `category`
  MODIFY `category_id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `companies`
--
ALTER TABLE `companies`
  MODIFY `id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `company_codes`
--
ALTER TABLE `company_codes`
  MODIFY `id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `favourite_memories`
--
ALTER TABLE `favourite_memories`
  MODIFY `id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `location`
--
ALTER TABLE `location`
  MODIFY `location_id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `memories`
--
ALTER TABLE `memories`
  MODIFY `memory_id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `memory_invites`
--
ALTER TABLE `memory_invites`
  MODIFY `invite_id` bigint NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `payments`
--
ALTER TABLE `payments`
  MODIFY `payment_id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `plan_events`
--
ALTER TABLE `plan_events`
  MODIFY `event_id` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `plan_expenses`
--
ALTER TABLE `plan_expenses`
  MODIFY `expense_id` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `plan_items`
--
ALTER TABLE `plan_items`
  MODIFY `item_id` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `plan_item_comments`
--
ALTER TABLE `plan_item_comments`
  MODIFY `comment_id` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `plan_poll_options`
--
ALTER TABLE `plan_poll_options`
  MODIFY `option_id` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `season`
--
ALTER TABLE `season`
  MODIFY `season_id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `subscriptions`
--
ALTER TABLE `subscriptions`
  MODIFY `subscription_id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `subscription_history`
--
ALTER TABLE `subscription_history`
  MODIFY `history_id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `subscription_plans`
--
ALTER TABLE `subscription_plans`
  MODIFY `plan_id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `tag`
--
ALTER TABLE `tag`
  MODIFY `tag_id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `weather`
--
ALTER TABLE `weather`
  MODIFY `weather_id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT für Tabelle `webhook_logs`
--
ALTER TABLE `webhook_logs`
  MODIFY `log_id` int NOT NULL AUTO_INCREMENT;

--
-- Constraints der exportierten Tabellen
--

--
-- Constraints der Tabelle `activity`
--
ALTER TABLE `activity`
  ADD CONSTRAINT `activity_ibfk_1` FOREIGN KEY (`location_id`) REFERENCES `location` (`location_id`) ON DELETE SET NULL,
  ADD CONSTRAINT `activity_ibfk_2` FOREIGN KEY (`base_memory_id`) REFERENCES `memories` (`memory_id`) ON DELETE SET NULL;

--
-- Constraints der Tabelle `company_codes`
--
ALTER TABLE `company_codes`
  ADD CONSTRAINT `company_codes_ibfk_1` FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`);

--
-- Constraints der Tabelle `favourite_memories`
--
ALTER TABLE `favourite_memories`
  ADD CONSTRAINT `fk_memory` FOREIGN KEY (`memory_id`) REFERENCES `memories` (`memory_id`);

--
-- Constraints der Tabelle `has_season`
--
ALTER TABLE `has_season`
  ADD CONSTRAINT `has_season_ibfk_1` FOREIGN KEY (`activity_id`) REFERENCES `activity` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `has_season_ibfk_2` FOREIGN KEY (`season_id`) REFERENCES `season` (`season_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `has_tags`
--
ALTER TABLE `has_tags`
  ADD CONSTRAINT `has_tags_ibfk_1` FOREIGN KEY (`activity_id`) REFERENCES `activity` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `has_tags_ibfk_2` FOREIGN KEY (`tag_id`) REFERENCES `tag` (`tag_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `has_weather`
--
ALTER TABLE `has_weather`
  ADD CONSTRAINT `has_weather_ibfk_1` FOREIGN KEY (`activity_id`) REFERENCES `activity` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `has_weather_ibfk_2` FOREIGN KEY (`weather_id`) REFERENCES `weather` (`weather_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `is_bookmarked`
--
ALTER TABLE `is_bookmarked`
  ADD CONSTRAINT `fk_activity_id` FOREIGN KEY (`activity_id`) REFERENCES `activity` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `memories`
--
ALTER TABLE `memories`
  ADD CONSTRAINT `fk_activity` FOREIGN KEY (`activity_id`) REFERENCES `activity` (`id`),
  ADD CONSTRAINT `memories_ibfk_2` FOREIGN KEY (`location_id`) REFERENCES `location` (`location_id`);

--
-- Constraints der Tabelle `memory_invites`
--
ALTER TABLE `memory_invites`
  ADD CONSTRAINT `fk_memory_invites_memory` FOREIGN KEY (`memory_id`) REFERENCES `memories` (`memory_id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_memory_invites_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL;

--
-- Constraints der Tabelle `memory_photos`
--
ALTER TABLE `memory_photos`
  ADD CONSTRAINT `fk_memory_photos_memory` FOREIGN KEY (`memory_id`) REFERENCES `memories` (`memory_id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_memory_photos_session` FOREIGN KEY (`upload_session_id`) REFERENCES `upload_sessions` (`session_id`) ON DELETE SET NULL;

--
-- Constraints der Tabelle `payments`
--
ALTER TABLE `payments`
  ADD CONSTRAINT `fk_payment_subscription` FOREIGN KEY (`subscription_id`) REFERENCES `subscriptions` (`subscription_id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_payment_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `placeholders`
--
ALTER TABLE `placeholders`
  ADD CONSTRAINT `fk_placeholders_claimed_by` FOREIGN KEY (`claimed_by_user_id`) REFERENCES `users` (`user_id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_placeholders_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `placeholder_has_memory`
--
ALTER TABLE `placeholder_has_memory`
  ADD CONSTRAINT `fk_phm_memory` FOREIGN KEY (`memory_id`) REFERENCES `memories` (`memory_id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_phm_placeholder` FOREIGN KEY (`placeholder_id`) REFERENCES `placeholders` (`id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `plan_availability`
--
ALTER TABLE `plan_availability`
  ADD CONSTRAINT `fk_pa_response` FOREIGN KEY (`memory_id`,`user_id`) REFERENCES `plan_availability_responses` (`memory_id`, `user_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `plan_availability_responses`
--
ALTER TABLE `plan_availability_responses`
  ADD CONSTRAINT `fk_par_memory` FOREIGN KEY (`memory_id`) REFERENCES `memories` (`memory_id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_par_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `plan_bookings`
--
ALTER TABLE `plan_bookings`
  ADD CONSTRAINT `fk_pb_item` FOREIGN KEY (`item_id`) REFERENCES `plan_items` (`item_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `plan_currency`
--
ALTER TABLE `plan_currency`
  ADD CONSTRAINT `fk_pc_memory` FOREIGN KEY (`memory_id`) REFERENCES `memories` (`memory_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `plan_currency_rates`
--
ALTER TABLE `plan_currency_rates`
  ADD CONSTRAINT `fk_pcr_memory` FOREIGN KEY (`memory_id`) REFERENCES `memories` (`memory_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `plan_date_finder`
--
ALTER TABLE `plan_date_finder`
  ADD CONSTRAINT `fk_pdf_memory` FOREIGN KEY (`memory_id`) REFERENCES `memories` (`memory_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `plan_destination`
--
ALTER TABLE `plan_destination`
  ADD CONSTRAINT `fk_pd_memory` FOREIGN KEY (`memory_id`) REFERENCES `memories` (`memory_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `plan_events`
--
ALTER TABLE `plan_events`
  ADD CONSTRAINT `fk_plan_events_memory` FOREIGN KEY (`memory_id`) REFERENCES `memories` (`memory_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `plan_expenses`
--
ALTER TABLE `plan_expenses`
  ADD CONSTRAINT `fk_pe_memory` FOREIGN KEY (`memory_id`) REFERENCES `memories` (`memory_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `plan_expense_shares`
--
ALTER TABLE `plan_expense_shares`
  ADD CONSTRAINT `fk_pes_expense` FOREIGN KEY (`expense_id`) REFERENCES `plan_expenses` (`expense_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `plan_items`
--
ALTER TABLE `plan_items`
  ADD CONSTRAINT `fk_plan_items_memory` FOREIGN KEY (`memory_id`) REFERENCES `memories` (`memory_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `plan_item_assignees`
--
ALTER TABLE `plan_item_assignees`
  ADD CONSTRAINT `fk_pia_item` FOREIGN KEY (`item_id`) REFERENCES `plan_items` (`item_id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_pia_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `plan_item_comments`
--
ALTER TABLE `plan_item_comments`
  ADD CONSTRAINT `fk_pic_item` FOREIGN KEY (`item_id`) REFERENCES `plan_items` (`item_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `plan_item_reactions`
--
ALTER TABLE `plan_item_reactions`
  ADD CONSTRAINT `fk_pir_item` FOREIGN KEY (`item_id`) REFERENCES `plan_items` (`item_id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_pir_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `plan_milestones`
--
ALTER TABLE `plan_milestones`
  ADD CONSTRAINT `fk_pm_memory` FOREIGN KEY (`memory_id`) REFERENCES `memories` (`memory_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `plan_polls`
--
ALTER TABLE `plan_polls`
  ADD CONSTRAINT `fk_pp_item` FOREIGN KEY (`item_id`) REFERENCES `plan_items` (`item_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `plan_poll_options`
--
ALTER TABLE `plan_poll_options`
  ADD CONSTRAINT `fk_ppo_item` FOREIGN KEY (`item_id`) REFERENCES `plan_items` (`item_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `plan_poll_votes`
--
ALTER TABLE `plan_poll_votes`
  ADD CONSTRAINT `fk_ppv_option` FOREIGN KEY (`option_id`) REFERENCES `plan_poll_options` (`option_id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_ppv_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `subscriptions`
--
ALTER TABLE `subscriptions`
  ADD CONSTRAINT `fk_subscription_plan` FOREIGN KEY (`plan_id`) REFERENCES `subscription_plans` (`plan_id`),
  ADD CONSTRAINT `fk_subscription_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `subscription_history`
--
ALTER TABLE `subscription_history`
  ADD CONSTRAINT `fk_history_subscription` FOREIGN KEY (`subscription_id`) REFERENCES `subscriptions` (`subscription_id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_history_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `tag`
--
ALTER TABLE `tag`
  ADD CONSTRAINT `tag_ibfk_1` FOREIGN KEY (`category_id`) REFERENCES `category` (`category_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `upload_sessions`
--
ALTER TABLE `upload_sessions`
  ADD CONSTRAINT `fk_upload_sessions_memory` FOREIGN KEY (`memory_id`) REFERENCES `memories` (`memory_id`) ON DELETE CASCADE;

--
-- Constraints der Tabelle `users`
--
ALTER TABLE `users`
  ADD CONSTRAINT `fk_company` FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`),
  ADD CONSTRAINT `users_ibfk_1` FOREIGN KEY (`location_id`) REFERENCES `location` (`location_id`);

--
-- Constraints der Tabelle `user_has_memory`
--
ALTER TABLE `user_has_memory`
  ADD CONSTRAINT `user_has_memory_ibfk_2` FOREIGN KEY (`memory_id`) REFERENCES `memories` (`memory_id`);
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
