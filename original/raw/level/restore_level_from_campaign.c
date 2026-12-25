#include "../original.h"

// 00485f80
/* As init_level_from_campaign, but for a saved game: also stored shots, attributes, flags and
   alliances from the campaign record */

void restore_level_from_campaign(int level)

{
  int i;
  uint *file_profile;
  byte *record_attributes;
  int j;
  uint *profile_from;
  byte *attributes_from;
  byte (*attributes) [48];
  T_tribe_profile *profile;
  T_tribe_profile *profile_to;
  byte (*attributes_to) [48];

  j = 0;
  game_state.level_objectives[0] = 0;
  game_state.level_objectives[1] = 0;
  game_state.level_objectives[2] = 0;
  game_state.level_objectives[3] = 0;
  game_state.level_objectives[4] = 0;
  game_state.level_objectives[5] = 0;
  game_state.level_objectives[6] = 0;
  game_state.level_objectives[7] = 0;
  game_state.level_objectives[8] = 0;
  game_state.level_objectives[9] = 0;
  game_state.level_objectives[10] = 0;
  game_state.level_objectives[0xb] = 0;
  profile = game_state.profiles;
  for (i = 0x38; i != 0; i = i + -1) {
    profile->spells = 0;
    profile = (T_tribe_profile *)&profile->buildings;
  }
  attributes = game_state.computer_attributes;
  for (i = 0x30; i != 0; i = i + -1) {
    *(byte *)((int)attributes + 0) = 0;
    *(byte *)((int)attributes + 1) = 0;
    *(byte *)((int)attributes + 2) = 0;
    *(byte *)((int)attributes + 3) = 0;
    attributes = (byte (*) [48])(*attributes + 4);
  }
  game_state.player_kills[0] = 0;
  game_state.player_kills[1] = 0;
  game_state.player_kills[2] = 0;
  game_state.player_kills[3] = 0;
  game_state.level_result = 0;
  PART(game_state,800572,2) = 0;
  game_state.alliances[0] = 0;
  game_state.alliances[1] = 0;
  game_state.alliances[2] = 0;
  game_state.alliances[3] = 0;
  if (level != 99) {
    PART(game_state.level_objectives,4,4) = *(undefined4 *)(level_table + level * 0x18 + 0x44);
    PART(game_state.level_objectives,0,4) = *(undefined4 *)(level_table + level * 0x18 + 0x40);
    PART(game_state.level_objectives,8,4) = *(undefined4 *)(level_table + level * 0x18 + 0x48);
    file_profile = (uint *)campaign_record;
    profile = game_state.profiles;
    for (i = 0xe; i != 0; i = i + -1) {
      profile->spells = *file_profile;
      file_profile = file_profile + 1;
      profile = (T_tribe_profile *)&profile->buildings;
    }
    if (0 < (int)(level_header.tribe_count - 1)) {
      profile = game_state.profiles;
      file_profile = (uint *)&computer_files[0].field_0x50;
      do {
        profile = profile + 1;
        profile_from = file_profile;
        profile_to = profile;
        for (i = 0xe; i != 0; i = i + -1) {
          profile_to->spells = *profile_from;
          profile_from = profile_from + 1;
          profile_to = (T_tribe_profile *)&profile_to->buildings;
        }
        j = j + 1;
        file_profile = file_profile + 0x24;
      } while (j < (int)(level_header.tribe_count - 1));
    }
    i = 0;
    if (level_header.tribe_count != 1 && -1 < (int)(level_header.tribe_count - 1)) {
      attributes = game_state.computer_attributes;
      record_attributes = campaign_record + level * 0xa4 + 100;
      do {
        attributes = attributes + 1;
        attributes_from = record_attributes;
        attributes_to = attributes;
        for (j = 0xc; j != 0; j = j + -1) {
          *(undefined4 *)*attributes_to = *(undefined4 *)attributes_from;
          attributes_from = attributes_from + 4;
          attributes_to = (byte (*) [48])(*attributes_to + 4);
        }
        i = i + 1;
        record_attributes = record_attributes + 0x30;
      } while (i < (int)(level_header.tribe_count - 1));
    }
    level = level * 0xa4;
    PART(game_state.player_kills,4,4) = *(undefined4 *)(campaign_record + level + 0x5c);
    PART(game_state.player_kills,0,4) = *(undefined4 *)(campaign_record + level + 0x58);
    PART(game_state,800570,4) = *(undefined4 *)(campaign_record + level + 0x60);
    PART(game_state.alliances,0,4) = *(undefined4 *)(campaign_record + level + 0xf8);
  }
  return;
}
