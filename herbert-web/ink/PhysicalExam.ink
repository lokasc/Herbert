VAR scalyPlaques_examined = false
VAR JVD_examined = false
VAR S3gallop_examined = false
VAR clubbing_examined = false
VAR bibasilarCrackles_examined = false
VAR empathy = 0
VAR medications_question_asked = false
VAR oxygen_question_asked = false
VAR feet_examined = false
VAR abdomen_examined = false

-> Ask_Permission_Examine_Question

=== Nurse_Feedback(line) ===
NURSE: "{line}" #nursenotification 
+ [Continue] -> Physical_Exam

=== function give_empathy(amount, count_it) ===
{ count_it:
    ~ empathy = MAX(-5, MIN(empathy + amount, 5))
}

=== Ask_Permission_Examine_Question ===
YOU: "For this part of the examination, I need to take a closer look at your torso."
+ [YOU: "Do you mind if I touch you?"]
    ~ give_empathy(1, Ask_Permission_Examine_Question == 1)
    -> Examine_Torso_Response_1
+ [YOU: "I’m sorry if this makes you feel uncomfortable or awkward, but may I please have permission to touch you?"]
    ~ give_empathy(-1, Ask_Permission_Examine_Question == 1)
    -> Examine_Torso_Response_2
+ [YOU: "Please remain still while I examine your body."]
    ~ give_empathy(-1, Ask_Permission_Examine_Question == 1)
    -> Examine_Torso_Response_3

=== Examine_Torso_Response_1 ===
HERBERT: "Sure thing." 
Current empathy: {empathy} #empathyscore
+ [Continue] -> Nurse_Feedback("Great job considering Herbert’s feelings.")

=== Examine_Torso_Response_2 ===
HERBERT: "It’s fine. I'm not a kid." #angry
Herbert huffs and removes his shirt quickly.
Current empathy: {empathy} #empathyscore
+ [Continue] -> Nurse_Feedback("Avoid sounding judgemental or condescending.")

=== Examine_Torso_Response_3 ===
HERBERT: "Would it have killed you to ask before touching me?" #angry
Current empathy: {empathy} #empathyscore
+ [Continue] -> Nurse_Feedback("Ask patients for consent before physical touch.")

/// These show up after clicking physical symptoms

=== Physical_Exam ===
* [Scaly plaques] -> ScalyPlaques_Question
* [Abdomen swelling] -> Abdomen_Question
* [Click heart/lungs] -> Heart_Lungs_Question
* [Jugular venous distension] -> JVD_Question
* [Clubbing] -> Clubbing_Question
* [Lower Extremity Swelling] -> Feet_Question
* [END EXAM] -> End_Exam

=== Heart_Lungs_Question ===
What would you like to examine?

* [Heart] -> S3Gallop_Question
* [Lungs] -> BibasilarCrackles_Question

=== Abdomen_Question ===
YOU: "There's some swelling in your abdomen."
HERBERT: "Why is that happening?"
YOU: "Swelling can happen..."

+ {medications_question_asked}[YOU: "...when patients like you skip your water pill."]
    ~ give_empathy(-1, Abdomen_Question == 1)
    -> Abdomen_Response_1
+ {not medications_question_asked}[YOU: "...due to fluid retention. Have you been taking your water pill?"] -> Abdomen_Response_1_2
+ [YOU: "...in some cases like yours. You need to be more careful."] -> Abdomen_Response_2
+ [YOU: "...but if you eat  more vegetables it will go away."]
    ~ give_empathy(-1, Abdomen_Question == 1)
    -> Abdomen_Response_3

=== Abdomen_Response_1 ===
Herbert looks ashamed.
+ [Continue] -> Nurse_Feedback("Avoid sounding judgemental or condescending.")

=== Abdomen_Response_1_2 ===
~ abdomen_examined = true
HERBERT: "Sometimes I...skip it."
HERBERT: "I always have to use the bathroom and I've been feeling too tired for that these days."
+ [Continue] -> Nurse_Feedback("Good job! You got the information you needed without judging your patient.")

=== Abdomen_Response_2 ===
HERBERT: "Is that why my weight has gone up?"
YOU: "It certainly could be."
+ [Continue] -> Nurse_Feedback("Good job communicating, but it looks like you missed something...")

=== Abdomen_Response_3 ===
HERBERT: "Really?"
Herbert looks skeptical.
+ [Continue] -> Nurse_Feedback("Do not lie to patients, even to convince them to change their habits.")

=== ScalyPlaques_Question ===
YOU: "I notice some scaly plaques on your side."
+ [YOU: "You don't look like you're dealing with the pain well."]
    ~ give_empathy(-1, ScalyPlaques_Question == 1)
    -> ScalyPlaques_Response_1
+ [YOU: "I need the exact date this started. Try to be as accurate as possible."]
    -> ScalyPlaques_Response_2
+ [YOU: "Have you noticed this anywhere else?"]
    -> ScalyPlaques_Response_3

=== ScalyPlaques_Response_1===
HERBERT: "I'm tougher than you think I am."
Current empathy: {empathy} #empathyscore
+ [Continue] -> Nurse_Feedback("Avoid sounding judgemental or condescending.")

=== ScalyPlaques_Response_2 ===
HERBERT: "You really expect me to remember that? As if."
+ [Continue] -> Nurse_Feedback("Don't ask questions that are too specific or difficult for patients to answer.")

=== ScalyPlaques_Response_3 ===
~ scalyPlaques_examined = true
HERBERT: "No I haven't, just here."
+ [Continue] -> Nurse_Feedback("Great job! You got the information you needed!")

/////// this would be redundant with Heart Rate chart question
=== S3Gallop_Question ===
YOU: "I’m hearing an S3 Gallop."
HERBERT: "What’s that?"
YOU: "An S3 Gallop is..."
+ [YOU: "...a tertiary low-frequency vibration in the left or right ventricle."] -> S3Gallop_Response_1
+ [YOU: "...like a third beat that means your heart is working harder than usual."]
    ~ give_empathy(1, S3Gallop_Question == 1)
-> S3Gallop_Response_2
+ [YOU: "...actually, all you need to know is that it’s abnormal and could cause problems."]
   	~ give_empathy(-1, S3Gallop_Question == 1)
-> S3Gallop_Response_3

=== S3Gallop_Response_1 ===
Herbert nods along, but looks absolutely confused.
+ [Continue] -> Nurse_Feedback("Use familiar language instead of clinical terms.")

=== S3Gallop_Response_2 ===
~ S3gallop_examined = true
HERBERT: "Okay. Makes sense."
Current empathy: {empathy} #empathyscore
+ [Continue] -> Nurse_Feedback("Great job communicating with your patient!")

=== S3Gallop_Response_3 ===
HERBERT: "Oh…"
Herbert looks worried.
Current empathy: {empathy} #empathyscore
+ [Continue] -> Nurse_Feedback("Try to avoid worrying patients.")

=== JVD_Question ===
YOU: "Could I get you to tilt backward a bit?"
HERBERT: "Okay."
YOU: "I notice a distention here on your neck."
+ [YOU: "It’s probably just some age-related swelling."] -> JVD_Response_1
+ [YOU: "Which means blood might be backed up here. Do you find it harder to breathe at this angle?"] -> JVD_Response_2
+ [YOU: "This means you have a 5cm jugular venous distention at a 45 degree angle."] -> JVD_Response_3

=== JVD_Response_1 ===
HERBERT: "Phew. I was a bit worried about that."
+ [Continue] -> Nurse_Feedback("Do not lie to patients, even to make them feel better.")

=== JVD_Response_2 ===
~ JVD_examined = true
HERBERT: "Yes it’s much harder."
YOU: "Okay, I’ll note that."
+ [Continue] -> Nurse_Feedback("Great job! You got the information you needed!")

=== JVD_Response_3 ===
Herbert looks completely lost.
+ [Continue] -> Nurse_Feedback("Use familiar language instead of clinical terms.")

=== Clubbing_Question === 
YOU: "It looks like there’s some clubbing in the fingers."
HERBERT: "Huh? What do you mean?"
YOU: "Clubbing fingers are..."
+ [YOU: "...often caused by low oxygen levels."] -> Clubbing_Response_1
+ [YOU: "...associated with age. You should keep track of this."] -> Clubbing_Response_2
+ [YOU: "...a sign you have severe digital clubbing and nail separation."] -> Clubbing_Response_3

=== Clubbing_Response_1 ===
~ clubbing_examined = true
HERBERT: "Ah ok. Because of my breathing?"
YOU: "That seems to be related, yes."
+ [Continue] -> Nurse_Feedback("Great job communicating with your patient!")

=== Clubbing_Response_2 ===
HERBERT: "I see. I'll try my best to do that...I guess."
+ [Continue] -> Nurse_Feedback("Do not lie to patients, even to make them feel better.")

=== Clubbing_Response_3 ===
Herbert frowns in confusion.
+ [Continue] -> Nurse_Feedback("Use familiar language instead of clinical terms.")

=== BibasilarCrackles_Question ===
YOU: "I hear some crackles in your lungs."
HERBERT: "Yeah what causes that?"
+ [YOU: "It’s too complicated to explain, you probably wouldn’t understand."]
    ~ give_empathy(-1, BibasilarCrackles_Question == 1)
    -> Crackles_Response_1
+ [YOU: "It’s basically fluid build-up in the lungs."]
    ~ give_empathy(1, BibasilarCrackles_Question == 1)
    -> Crackles_Response_2
+ [YOU: "Frankly it means your lungs may be permanently damaged."] -> Crackles_Response_3

=== Crackles_Response_1 ===
HERBERT: "I’m not as stupid as you think." #angry
Current empathy: {empathy} #empathyscore
+ [Continue] -> Nurse_Feedback("Avoid sounding judgemental or condescending.")

=== Crackles_Response_2 ===
~ bibasilarCrackles_examined = true
Herbert nods.
Current empathy: {empathy} #empathyscore
+ [Continue] -> Nurse_Feedback("Good job communicating with your patient!")

=== Crackles_Response_3 ===
Herbert looks very concerned.
+ [Continue] -> Nurse_Feedback("Try to avoid worrying patients.")

=== Feet_Question ===
YOU: "There's some swelling in your lower legs here."

+ [YOU: "I'm sure you understand by now why this is happening."] -> Feet_Response_1
+ [YOU: "When did you first notice this?"] -> Feet_Response_2
+ [YOU: "Are you still able to walk like this?"] -> Feet_Response_3

=== Feet_Response_1 ===
HERBERT: "No...are you going to tell me?"
YOU: "It's a side effect of your body retaining fluid, obviously."
+ [Continue] -> Nurse_Feedback("Avoid sounding judgemental or condescending.")

=== Feet_Response_2 ===
HERBERT: "Hmm...About the same time when my weight started going up."
~ feet_examined = true
+ [Continue] -> Nurse_Feedback("Great job! You got the information you needed!")

=== Feet_Response_3 ===
HERBERT: "Well I got here somehow didn't I?"
+ [Continue] -> Nurse_Feedback("Avoid sounding judgemental or condescending.")

=== End_Exam ===

->END
