// Levels and the campaign.
#pragma once
#include "records/basics.h"

extern "C" {
  /** Keep what Blue has learned for the next missions. */
  void store_level_in_campaign(i32 level);
  void send_network_result(i32 all_allied, u32 living_tribes);
  void autosave();
}
