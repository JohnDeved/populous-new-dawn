#include "../original.h"

// 004860c0
/* Store what Blue knows and the attributes, flags and alliances of a level in the campaign record
    */

void store_level_in_campaign(int level)

{
  undefined4 kills_2_and_3;
  undefined4 result_and_gap;
  undefined4 alliances;
  int left;
  int record;
  byte *record_attributes;
  byte (*attributes) [48];
  int tribe_index;
  T_tribe_profile *profile_word;
  byte (*from) [48];
  uint *record_word;
  byte *to;

  if (level != 99) {
    tribe_index = 0;
    profile_word = game_state.profiles;
    record_word = (uint *)campaign_record;
    for (left = 0xe; left != 0; left = left + -1) {
      *record_word = profile_word->spells;
      profile_word = (T_tribe_profile *)&profile_word->buildings;
      record_word = record_word + 1;
    }
    if (level_header.tribe_count != 1 && -1 < (int)(level_header.tribe_count - 1)) {
      attributes = game_state.computer_attributes;
      record_attributes = campaign_record + level * 0xa4 + 100;
      do {
        attributes = attributes + 1;
        from = attributes;
        to = record_attributes;
        for (left = 0xc; left != 0; left = left + -1) {
          *(undefined4 *)to = *(undefined4 *)*from;
          from = (byte (*) [48])(*from + 4);
          to = to + 4;
        }
        record_attributes = record_attributes + 0x30;
        tribe_index = tribe_index + 1;
      } while (tribe_index < (int)(level_header.tribe_count - 1));
    }
    result_and_gap = PART(game_state,800570,4);
    kills_2_and_3 = PART(game_state.player_kills,4,4);
    record = level * 0xa4;
    *(undefined4 *)(campaign_record + record + 0x58) = PART(game_state.player_kills,0,4);
    alliances = PART(game_state.alliances,0,4);
    *(undefined4 *)(campaign_record + record + 0x5c) = kills_2_and_3;
    *(undefined4 *)(campaign_record + record + 0x60) = result_and_gap;
    *(undefined4 *)(campaign_record + level * 0xa4 + 0xf8) = alliances;
  }
  return;
}
