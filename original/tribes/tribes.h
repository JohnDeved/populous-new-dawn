// The tribes: mana, winning and losing, and how a level begins for them.
#pragma once
#include "records/interface.h"
#include "records/state.h"

extern "C" {
  // Mana, mana.cpp

  void add_mana(Tribe *tribe, i32 amount);
  /** Mana that is paid out over many turns. The whole store then waits, 1000 turns or 50 in network games. */
  void add_slow_mana(TribeId tribe, i32 amount);
  /** What one person gives his tribe when mana is paid. */
  void person_mana(const Object *person, i32 *mana);
  void distribute_all_mana();
  /** Spend all the mana that came in this turn: for buildings that train, then for spells. */
  void distribute_mana(Tribe *tribe);
  /** How many spells charge, how many are paused, and the dearest that charges. Each answer may be left out. */
  void count_charging_spells(TribeId tribe, i32 *charging, i32 *paused, i32 *dearest);
  /** Full stores of every spell that a tribe knows. A computer tribe gets the most mana it can keep. */
  void fill_spells(Tribe *tribe);
  /** What lies in all its schools. */
  i32 stored_training_mana(const Tribe *tribe);
  /** What it costs to train `count` people. The more of them a tribe has, the dearer they are. */
  void training_cost(const Object *building, i32 *cost, i32 model, i32 count);

  // Winning and losing, outcome.cpp

  /** Every 16 turns from turn 32 on, see who has won or lost. */
  void process_outcome();
  /** Work out won and lost again after a network game was loaded. */
  void refresh_result_flags();
  void clear_outcome();
  /** The end of a tribe: its ghosts and stones go, and its buildings fall one after the other. */
  void defeat_tribe(u8 tribe);
  /** 1 when a tribe is not in the level, or was beaten at least 96 turns ago. */
  i8 is_tribe_out(i32 tribe);
  /** 1 in the 96 turns after a tribe was beaten. */
  u8 is_tribe_being_defeated(i32 tribe);
  i32 count_living_tribes();
  /** Go on to the star map. */
  void leave_result();

  // Statistics, statistics.cpp

  void clear_tribe_statistics(TribeId tribe);
  void add_tribe_statistic(TribeId tribe, Statistic statistic, i32 amount);
  /** Count a spell or building that the player keeps, once each. */
  void count_permanent_reward(TribeId tribe, Statistic statistic, u8 model);

  // The last stand of a computer tribe, last_stand.cpp

  /** A script command: everybody goes for the player, whatever he does now. */
  void start_last_stand(Tribe *tribe);
  /** Send the whole tribe at the player's Shaman, or at his people when she is dead. */
  void order_forced_attack(Tribe *tribe);
  /** Give this order again when she comes or goes, or when a script has asked for it. */
  void step_forced_attacks();

  // The building phase of network games, land_shaping.cpp

  void begin_land_shaping();
  void step_land_shaping();
  void end_land_shaping();

  // The start of a level, setup.cpp

  void number_tribes();
  /** Player, Dakini, Chumara and Matak, in the language of the game. */
  void reset_tribe_names();
  void init_tribe(i8 tribe);
  /** Look at the cell of the Shaman. */
  void reset_tribe_camera(Tribe *tribe);
  /** She will return where she stands now. */
  void set_shaman_start_point(Tribe *tribe);
  /** Send her to make her site. In the Prison she becomes a prisoner instead. */
  void order_shaman_start(Tribe *tribe);
  /** An option for human tribes: no Shaman, and spells from anywhere. */
  void set_shamanless_casting(Tribe *tribe, i8 is_on);
  /** Note what the player sees and points at. */
  void store_camera_position(CameraPlace *place);

  // People and buildings of a tribe, limits.cpp

  /** Whether another person may be born. `ignores_huts`: only the limit of 200 people counts. */
  u8 birth_allowed(TribeId tribe, i8 ignores_huts);
  /** Work until the next birth. It grows with every 10 people. */
  i32 birth_work_needed(TribeId tribe, i8 hut_model);
  /** Fewer than 80 buildings and plans. */
  u8 tribe_can_build_more(TribeId tribe);
  /** Not 0 for friends, and when one of the two belongs to nobody. */
  u8 objects_allied(const Object *object, const Object *other);
  /** People in this state and of one of these models go back to what they do without orders. -1 is no model. */
  void release_selected_of_models(Tribe *tribe, i8 state, i32 model_1, i32 model_2, i32 model_3);

  void empty_4199b0(void *unused);
  void empty_41b230();
}

/** The body out of which the Shaman would come back. */
inline bool is_shamans_body(const Object &object) {
  return object.is(HelperModel::body) && object.as_body.new_model == PersonModel::shaman;
}
