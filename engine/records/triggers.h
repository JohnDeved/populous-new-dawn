// Triggers, rewards and other general objects.
#pragma once
#include "records/land.h"

enum class GeneralModel : u8 {
  light = 1,
  reward,
  still_model,
  flying_model,
  flag,
  trigger,
  workpiece,  // vehicle that is being built
  picture,    // the glow of a reward, or the body of an Angel
  hut_annex,
  reward_picture,  // floats above a site before it is won
};

enum class GeneralState : u8 {
  light = 1,
  aligned_model,
  still,
  reward,
  trigger,
  workpiece,
  hut_annex,
  reward_picture,
  picture,
  follows_link,
};

enum class TriggerKind : u8 { worship, turns, tribe_defeated, shaman_worship, vault, angel_statue };

enum class TriggerFlag : u8 {
  on = 0x1,
  forced = 0x2,  // by a script or a vault
  was_used = 0x4,
  someone_prays = 0x8,
  gives_knowledge = 0x10,
  gives_shot = 0x20,
  player_was_warned = 0x40,
};

/** What `rewards` hold: a Kind, except for mana. */
enum class RewardKind : u8 { building = 2, mana = 6, spell = 11 };
enum class RewardMode : u8 { lasting = 1, one_shot = 3 };

constexpr int most_trigger_links = 10;
/** A picture with this sprite is the one of a mana reward. */
constexpr u16 mana_reward_sprite = 0x420;
constexpr i16 turns_until_award = 82;  // after somebody has won it
constexpr u16 reward_cue = 0x70;       // the sound then

#pragma pack(push, 1)

struct TriggerPart {
  static constexpr u8 no_leader = 255;

  TriggerKind kind;
  u8 radius;  // cells
  u8 chance;  // it fires 1 time in this many, 0 always
  i8 uses;    // 0 without a limit
  u8 unknown_6c;
  u8 flags;
  u8 reset_request;
  u8 contest_timer;
  u8 starts_off;
  u8 give_to_worshippers;  // else to the tribe in the level file
  ObjectId links[most_trigger_links];
  i16 people_by_tribe[4];
  i16 wanted_people;  // for full speed. Kind turns: the turns, kind tribe_defeated: the tribe
  i16 restart_timer;
  ObjectId head;  // the Stone Head or Vault
  i16 restart_delay;
  i32 work;
  i32 work_needed;
  i16 fire_delay;
  u8 leader;  // tribe with most people
  u8 unknown_a1;
  i16 reuse_work;
  u8 unknown_a4[0xb3 - 0xa4];

  bool has(TriggerFlag flag) const { return flags & u8(flag); }
  void set(TriggerFlag flag) { flags |= u8(flag); }
  void clear(TriggerFlag flag) { flags &= ~u8(flag); }
};
static_assert(sizeof(TriggerPart) == 0xb3 - 0x68);

struct RewardPart {
  u8 unknown_68[0x70 - 0x68];
  i32 mana;
  i32 model;  // of the spell or building
  ObjectId glow;
  i16 timer;
  RewardKind kind;
  u8 automatic;  // 0: it waits for a person with order 29
  TribeId winner;
  i8 hide_timer;
  RewardMode mode;
  u8 unknown_81[0xb3 - 0x81];
};
static_assert(sizeof(RewardPart) == 0xb3 - 0x68);

struct RewardPicturePart {
  u8 unknown_68[0x74 - 0x68];
  i32 model;  // of the spell or building
  ObjectId glow;
  RewardKind kind;
  u8 unknown_7b[0xb3 - 0x7b];
};
static_assert(sizeof(RewardPicturePart) == 0xb3 - 0x68);

/** A 3D object that lies along the edges of its cell. */
struct AlignedModelPart {
  u8 unknown_68[0x7a - 0x68];
  MapPoint corner;
  u8 quarter_turn;
  u8 unknown_7f[0xb3 - 0x7f];
};
static_assert(sizeof(AlignedModelPart) == 0xb3 - 0x68);

struct LinkedObjectPart {
  u8 unknown_68[0xa4 - 0x68];
  ObjectId link;
  u8 unknown_a6[0xb3 - 0xa6];
};
static_assert(sizeof(LinkedObjectPart) == 0xb3 - 0x68);

struct HutAnnexPart {
  u8 unknown_68[0xa7 - 0x68];
  u8 socket;  // of the hut
  u8 unknown_a8[0xb3 - 0xa8];
};
static_assert(sizeof(HutAnnexPart) == 0xb3 - 0x68);

#pragma pack(pop)

extern "C" {
  extern Object *triggers;
}
