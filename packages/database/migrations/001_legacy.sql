-- Complete 33372bc schema baseline, including the fields missing in the old journal.
CREATE TYPE task_status AS ENUM ('todo','in-progress','completed','cancelled');
CREATE TABLE users (
 id varchar(255) PRIMARY KEY, name varchar(255), email varchar(255) NOT NULL UNIQUE,
 email_verified boolean DEFAULT false, image varchar(255), password varchar(255),
 welcome_mail_sent boolean DEFAULT false, created_at timestamp NOT NULL DEFAULT now(),
 updated_at timestamp NOT NULL DEFAULT now()
);
CREATE TABLE user_preferences (
 id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY, user_id varchar(255) NOT NULL UNIQUE,
 theme varchar(50) DEFAULT 'system', language varchar(10) DEFAULT 'en', timezone varchar(100),
 default_task_status varchar(50) DEFAULT 'todo', email_notifications varchar(50) DEFAULT 'enabled',
 task_reminders varchar(50) DEFAULT 'enabled', weekly_digest varchar(50) DEFAULT 'disabled',
 push_notifications varchar(50) DEFAULT 'disabled', plan varchar(50) DEFAULT 'free',
 stripe_customer_id varchar(255), stripe_subscription_id varchar(255),
 stripe_subscription_status varchar(50), stripe_price_id varchar(255), stripe_current_period_end timestamp,
 created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now()
);
CREATE TABLE tasks (
 id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY, user_id varchar(255) NOT NULL,
 title varchar(255) NOT NULL, description text, status task_status NOT NULL DEFAULT 'todo',
 due_date timestamp, completed_at timestamp, created_at timestamp NOT NULL DEFAULT now(),
 updated_at timestamp NOT NULL DEFAULT now()
);
