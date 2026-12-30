#include "../original.h"

// 0047ac10
void clear_rddata_chunk(void)

{
  rddata_chunk_data_0089798d.type = 0;
  PART(rddata_chunk_data_0089798d,2,2) = 0;
  PART(rddata_chunk_data_0089798d,4,4) = 0;
  DAT_00897995 = 0;
  return;
}
