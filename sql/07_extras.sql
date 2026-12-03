USE healthcare_db;

-- Application users (passwords stored as salted scrypt hashes, never plain text)
CREATE TABLE IF NOT EXISTS app_user (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(40) NOT NULL UNIQUE,
  full_name VARCHAR(80) NOT NULL,
  role ENUM('admin','doctor','reception','billing','user') NOT NULL,
  password_hash VARCHAR(200) NOT NULL
);
INSERT IGNORE INTO app_user (username, full_name, role, password_hash) VALUES
('admin','System Admin','admin','fe4d2c150d6edb36:00dfd9372bb0f31c0ecfc0c2e5e15ab80a2a77aa61ba684130f48a57cdbe74c5'),
('doctor','Dr. Meera Sharma','doctor','a5cb1325a4e94bae:810ced6fd6b67e3ee693ec6ad045a1a672b99b552b101b5c9c86bc63898bcecf'),
('reception','Front Desk','reception','4bd75d3c0eceefbf:1a82770cebf2db9f8f86b7dfc482e3c19786ccd8ee1b83419193edb0579726eb'),
('billing','Billing Desk','billing','59585c58692825fa:ceb1b5b4bfa9f11fca6509e73c570f8fcb36b097ed42fd6ab69b3307dec31494');

-- Reschedule a scheduled appointment without creating a double booking
DROP PROCEDURE IF EXISTS reschedule_appointment;
DELIMITER //
CREATE PROCEDURE reschedule_appointment(IN p_appt INT, IN p_date DATE, IN p_time TIME)
BEGIN
  DECLARE v_doc INT;
  DECLARE v_lock INT;
  DECLARE v_conflict INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN ROLLBACK; RESIGNAL; END;

  START TRANSACTION;
  SELECT doctor_id INTO v_doc FROM appointment WHERE appt_id = p_appt AND status = 'Scheduled' FOR UPDATE;
  IF v_doc IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only scheduled appointments can be rescheduled';
  END IF;
  SELECT doctor_id INTO v_lock FROM doctor WHERE doctor_id = v_doc FOR UPDATE;

  SELECT COUNT(*) INTO v_conflict FROM appointment
  WHERE doctor_id = v_doc AND appt_date = p_date AND appt_time = p_time
    AND status IN ('Scheduled','Completed') AND appt_id <> p_appt;
  IF v_conflict > 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Slot already booked';
  END IF;

  UPDATE appointment SET appt_date = p_date, appt_time = p_time WHERE appt_id = p_appt;
  COMMIT;
END //
DELIMITER ;
