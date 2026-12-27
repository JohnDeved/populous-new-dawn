#include "../original.h"

// 00426b60
/* Start a new campaign: an empty record with the first known spells, stored as the current game,
   whose saved levels go */

uint create_campaign_record(uint slot)

{
  char name[128];
  int i;

  level_flags = level_flags & 0xffffffef;
  for (i = 0; i < 0x1398; i = i + 1) {
    campaign_record[i] = 0;
  }
  for (i = 0; i < 8; i = i + 1) {
    campaign_record[i] = level_table[i];
  }
  campaign_record[0x34] = level_table[0x34];
  campaign_record[0x35] = level_table[0x35];
  _sprintf(name,s__s_02d__s_0059c1c4,s_SAVGAM_0059c1d0,slot,&DAT_00599830);
  i = 0;
  do {
    campaign_record[0x38 + i] = name[i];
    i = i + 1;
  } while (name[i - 1] != 0);
  campaign_record[0x1394] = (byte)slot;
  campaign_record[0x1395] = 0x6b;
  PART(campaign_record,5008,4) = PART(campaign_record,5008,4) & 0xfffffeff;
  campaign_record[0x1396] = 0;
  level_number = 0;
  if (write_campaign_record(campaign_record,0) == 0) {
    return 0;
  }
  delete_save_levels(0);
  return 1;
}
