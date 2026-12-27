// What effects have beyond every other object, and the models of effects and shots.
#pragma once
#include "records/basics.h"

enum class EffectModel : u8 { dust = 3, swamp = 18, splash = 65, late = 90 };
enum class ShotModel : u8 { firewarrior = 6 };

#pragma pack(push, 1)

struct EffectPart {
  u8 unknown_68[0x88 - 0x68];
  u8 camera_turn;  // in the final battle, angle per turn
  u8 unknown_89[0xb3 - 0x89];
};
static_assert(sizeof(EffectPart) == 0xb3 - 0x68);

#pragma pack(pop)

extern "C" {
  extern Object *swamps;
}
