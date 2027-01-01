"""Release only fixed, obsolete generated trees; keep live/latest rollback data.

The user authorized removing unused server content. Generated trees are
preferred; an older source/material file is eligible only when independent
byte-identical live and latest-rollback copies both remain verified intact.
Uploads, independent media, configuration, backups and active restoration
files are excluded. Only superseded indexes and retired booklet outputs may be losslessly compressed.
Default is a read-only plan. The runner supplies its measured checkout size.
"""
import argparse
import fcntl
import gzip
import hashlib
import json
import lzma
import os
from pathlib import Path
import re
import shutil
import stat
import tempfile
import zlib

LIVE = Path('/www/study-plan')
RELEASES = Path('/www/study-plan-releases')
BACKUPS = Path('/www/study-plan-data/backups')
LOCK = Path('/run/study-plan-release/lock')
COMMIT = '9dfe432628cc8d04a963e15918e2a21bef624f58'
PROTECTED = 'previous-' + COMMIT + '-53113702855-1'
OLDER = 'previous-7bad5a9451588cfd67b63cdbd25fb2355ad90669-53109082967-1'
# Activation of this stage was rolled back after the old navigation log marker
# was retired. Its private receipt must confirm restoration of this exact build.
SECTION_ROLLBACK = 'dfa4e0072a0e1a3122c4a71a2b68bfcb36c7fc4a-52498191240-1'
FAILED_STAGE = SECTION_ROLLBACK
FAILED_BASELINE = 'previous-de4c74037590d4ab52d5298900e7ac3f013300a6-52186313647-1'
# The PEP upload lost its connection after seeding but before build or activation.
INTERRUPTED_SEED = '13673194050036093ecc68b578223a553ddc097e-48915898908-1'
SEED_PACKAGE_SHA256 = '79299b9d0f500bae4c11da6c38e252038aa29486fa710f1ad14e62f16645a4b7'
EARLIER_DUPLICATES = 'previous-0add12fc94fdb6c2e0337dfd3b5eaadd4fe51a6d-44058067878-1'
# These older releases predate seed-release-upload.py's omission of identical
# authoring copies. Never map the distinct 020 recording or another collection.
AUTHORING_RELEASES = (
    'previous-01b3467c5a90bd6e44b5c7bea6dec3d6c49528f5-50573636933-1',
    'previous-06cd7b98df8d87d59e6dbc374255db305a1720e5-50545897864-1',
)
AUTHORING_DIR = Path('src/音频/1. 完整版：朗读句子和单词')
AUTHORING_COPIES = frozenset(f'{n:03d}.mp3' for n in range(1, 101) if n != 20)
# Only these stripped builds have been reviewed for redundant audio.
# Never enumerate the independent runtime collection.
RETIRED_TRACK_COPIES = (
    'previous-3e0334daa45d9f5280ccc6c7dad7447183dd35ea-52180372787-1',
    'previous-1e7b646158418364edc23dcae782ea71aebaea53-52153391550-1',
    'previous-ed84e58ac2401ac2ad88147add6f64ab90db68b1-52147073331-1',
    'previous-ffe62e8cf1c5eebaf0c8b7767b2ec0631f31e57f-52139339495-1',
    'previous-12dde7673f4e05b224f0cef4e51ff8c43648f4d1-52134146888-1',
    'previous-c599444dc2b6a2dedf386c7ece737cde84ffeb39-52124456743-1',
    'previous-d6cf437c0509e1cf9032efa161d6d824df024bd3-52057415290-1',
    'previous-f5221acfcf89e88a8d50f787a66041534e9a63fc-51926517172-1',
    'previous-edadacfc00aadd295b59007376f78c47a5a051e4-51922727646-1',
    'previous-a810779f721d8bc4010d09707cfa7cd45d3dad0d-51902658921-1',
    'previous-cfa85399cbbaa403e5f9a25fb6fd0b614c7b6efc-51896165335-1',
    'previous-c9213b31a5a12190a571513ab879f3c20a8d9c6f-51893292035-1',
    'previous-9f722b5f027ee919a803406adbbf667e2417209a-51886983754-1',
    'previous-ea6d7cca663b42f31494c8567e93bc96fc5f092a-51876640413-1',
    'previous-be827814c83395fa971e69a279eb4c28d14de010-51874221072-1',
    'previous-a73773775837fef3546fa4da714055f4c5944685-51870980391-1',
    'previous-5df675e3870a3dcccdd3e5108dedc1a6739e50e0-51863207270-1',
    'previous-9a0beac07fc741f55675d4e1b7a310ed84b4affa-50580252926-1',
    *AUTHORING_RELEASES,
    'previous-72b9d2c2ad5f180afa0e191b97e1b7acf6d45a48-50541828824-1',
    'previous-c946824eb61ff258140a17f7821c321644a42137-49109952066-1',
    'previous-ecafa55165e2cc99f625cb02320724a56d6f9c10-49028951967-1',
    'previous-cf0b8c2de9df0629281bfa92367aa4d1daa70903-49024112882-1',
    'previous-0ad51fb9a3f6ed0a99d466f1e12dc2325300fe40-49021327819-1',
    'previous-01903a6f39985fc554dfb2d6ae595dd70e0233b1-49019109818-1',
    'previous-c9e84fe9ead4dbb0e3e3ee3ff9a81266128516a4-49014261536-1',
    'previous-5610d0b78c2fb9c862d34dd1ebf4222119b22fdc-48937259144-1',
    'previous-82e5397eaa810e7f0801959b63620a01f1613b9d-48925277652-1',
    'previous-4c15b82a011a42a7e90eaa76a341f791cec80b69-48919568791-3',
    'previous-ceb6d63fe5c556274feabb4b0bc7d8bdd24f6bba-48806987962-1',
    'previous-bedf9ccae91490bdd1cbc917af82225ec778eeeb-46858495741-2',
    'previous-d349180828f6028a502acf6f54b3a4074fcf378c-46177230389-1',
    'previous-2d4dc67166b89eb195f176488c0e4f8503dfda7b-46164858288-1',
    'previous-e9ef3ce337fc3a65f74c76de6dda5b2c49e7e51a-46153821781-1',
    'previous-e7f71e063540fc878a5f8c1c92532b231a53d2c1-46018048805-1',
    'previous-c4c9eabd8613a4fe2b3560c021ec2c8bbe3629d5-46011125811-1',
    'previous-e07c65023715f6e74f67fa0dfe0756055caa2f44-45671713553-1',
    'previous-fc5895eae61b5b45c5a07c2fd91e3103361aa194-45669142939-1',
    'previous-bef9f3ddf790c6e5cb6cd530d9ecf5271b8b184f-45662919143-1',
    'previous-73d0d0dfdf73a4ad54e8a8ba7574dc02f06fc4e0-45661308854-1',
    'previous-60e9a73333ac50cff76867aecae88251ba10f940-45659180284-1',
    'previous-77e3a9de01775fc9f44db0fb5864091062b72579-45656349855-1',
    'previous-047c09791c7f5f806a2f42eb258d86869bfc9a02-45651888404-1',
    'previous-71560cdce049c6ddb45d340b8caee863df5d82ef-45649029009-1',
    'previous-36257f85ce485a9961f3b3043baac2ca4479000c-45644748583-1',
    'previous-2b199d450530813404cfe0050dc9d7fefe7d16af-45637628339-1',
    'previous-d067d900c73c374d43baba0767c271d60de0709e-45628569365-1',
    'previous-1da25d63eed7d354651c886ac468fffb69347499-45625924120-1',
    'previous-8a5022b071b5a30b97e2dccadc87cfe60fa8a222-45552652858-1',
    'previous-52494df3c4d4b439d6dbad8d9f24668aec494035-44885842599-1',
    'previous-d83c175cef7c8682638a9a6a45ac950c81c1a856-44837004221-1',
    'previous-b3409a406ec02d37596557c257f9b438790a31ac-44464580830-1',
    'previous-be86fb9e392bc3e9779b4465e751d228eb9c7df9-44458782126-1',
    EARLIER_DUPLICATES,
    'previous-c64ae9005711af6475daf44698224ba85048916a-43834284884-1',
    'previous-37adda11b81ee4c73c90d931656c0f5d22902103-43653324834-1',
)
DUPLICATE_RELEASES = RETIRED_TRACK_COPIES
CONTINUOUS_TRACK = Path('content/toefl-listening/6.6/continuous.m4a')
CONTINUOUS_DIGEST = 'c0ee75fde0a4facd6f3436dea5e39effa8d19d80586b8aa47248307d9a9d89a3'
RETIRED_CLIP = Path('content/toefl-listening/6.6/clip-20.m4a')
RETIRED_CLIP_DIGEST = '1efe261e865e79a1358030b9425179cc2e713d04cc88e4d28d5c5cf91c83dde5'
# Additional fixed duplicate paths for the failed focus attempt only.
FOCUS_RETRY_IDENTITIES = ('158b68454361e6f47a9b62914a9f0745eeaa4679-52184685171-1',
                          'previous-3e0334daa45d9f5280ccc6c7dad7447183dd35ea-52180372787-1')
FOCUS_RETRY_CLIPS = (
    (RETIRED_CLIP.with_name('clip-19.m4a'), '0a4b227affd958b4591288128f642c4ea74cadcf7b5e88ecc2a188c032e4e514'),
    (RETIRED_CLIP.with_name('clip-27.m4a'), 'eb9a3173f5602dc0c9c1d5ae9281640edccf037d0e9155ced52ff584a5e7c8fb'),
)
# These three fingerprints matched independent live and rollback originals in
# the read-only inventory for this release. Only stripped older copies qualify.
SECTION_RELEASE_BASELINE = 'previous-de4c74037590d4ab52d5298900e7ac3f013300a6-52186313647-1'
SECTION_RELEASE_CLIPS = (
    (RETIRED_CLIP.with_name('clip-26.m4a'), '0231a9b57a9e828067ae0f0b12c65f1ccb5dd5cf60ea672c669fa58ea90cbd83'),
    (RETIRED_CLIP.with_name('clip-17.m4a'), '696d4123d5f5d24c5eda61d35c2b60c416f025f71abfe4aabf197fc51b16a9be'),
    (RETIRED_CLIP.with_name('clip-16.m4a'), 'c2cf268ca01a16f76e5fb21dcb9fb4e853599deb692d6c396cb7702bb62c0b21'),
)
SECTION_ROLLBACK_CLIPS = (
    (RETIRED_CLIP.with_name('clip-24.m4a'), '1e7d612baa33803070c044a62b3a907ed61e74f8585d418692a15955de0c8488'),
    (RETIRED_CLIP.with_name('clip-13.m4a'), '65e6c6d95dfd014d3dc30418b7a701e8a3b5a2d7d18b687884577454ddbccfff'),
    (RETIRED_CLIP.with_name('clip-25.m4a'), 'db45f765085002cb55d3c29f0c835966222a9ebf5c7401c214bbb69f41d9e18e'),
    (RETIRED_CLIP.with_name('clip-18.m4a'), '7d21f67f0065050dbe457e3500a591ff2828562febb66f21bb4a02fa3e14d04b'),
    (RETIRED_CLIP.with_name('clip-15.m4a'), '783c6921a563c0edbafee4f48cf8e4d7a35aeb3d02510e514ce980689d8035b5'),
    (RETIRED_CLIP.with_name('clip-14.m4a'), '134408f4c758d4b6838f0b1630d29472bc7a6534594e289f3bcc709cfb75a0bc'),
)
# Verified for the exam-directory rollout. Both failed stages have private
# receipts; their previous builds are now the two named retained directories.
DIRECTORY_BASELINE = 'previous-0d561a2227f849c18617065fa8d25a14b5aeb0be-52503045146-1'
# The spring release ran out of root space after exhausting generated files
# and the archive fallbacks. Reuse the reviewed fingerprints only on this
# exact pair of deployments. Do not re-enable the old failed-stage cleanup.
SPRING_BASELINE = ('previous-0914d8c541e4741a43e800ec2a02c0184d9bbe01-52508323993-1', DIRECTORY_BASELINE)
DIRECTORY_STAGES = {
    FOCUS_RETRY_IDENTITIES[0]: ('preparation-failed', 'older', '3e0334daa45d9f5280ccc6c7dad7447183dd35ea'),
    SECTION_ROLLBACK: ('rolled-back', 'protected', 'de4c74037590d4ab52d5298900e7ac3f013300a6'),
}
DIRECTORY_CLIPS = (
    (RETIRED_CLIP.with_name('clip-15.m4a'), '783c6921a563c0edbafee4f48cf8e4d7a35aeb3d02510e514ce980689d8035b5'),
    (RETIRED_CLIP.with_name('clip-14.m4a'), '134408f4c758d4b6838f0b1630d29472bc7a6534594e289f3bcc709cfb75a0bc'),
    (RETIRED_CLIP.with_name('clip-27.m4a'), 'eb9a3173f5602dc0c9c1d5ae9281640edccf037d0e9155ced52ff584a5e7c8fb'),
    (RETIRED_CLIP.with_name('clip-11.m4a'), '934b006aa0f3dde22c62c6ad5d419575854ca3976ca90cfc97e694255d149bcc'),
    (RETIRED_CLIP.with_name('clip-01.m4a'), '49a4a331d33028f5cb7c922c0bf5eabf97b387d42cd39a8dcf69bb1512cd936b'),
    (RETIRED_CLIP.with_name('clip-06.m4a'), '7b9a70a3c2939ed9bc6e3baceba1c7f1a918d4cbfd165eba3ed1afe3895703a0'),
    (RETIRED_CLIP.with_name('clip-22.m4a'), '6c04af4de0c206023166e9161aeb9ce26a8fc548fad61528e7c71fafb8c73781'),
    (RETIRED_CLIP.with_name('clip-12.m4a'), 'e1f38e49430a53fe339ba7f988e3e6c65e48df754b97492cae45011eea53d78f'),
    (RETIRED_CLIP.with_name('clip-10.m4a'), 'c150a134ef04bf92bd4c9e412c243a8d1c9d27089eb25e959f8d611e68369fac'),
    (RETIRED_CLIP.with_name('clip-03.m4a'), '7cbd881b4159f7a110e8679c739b546c94967d010ea4f25559f89e7b23d6f183'),
    (RETIRED_CLIP.with_name('clip-05.m4a'), '8a04e07a120ae05c9695ba0e1cdea2e6da516abe31f6ca66e512f3fda2569baa'),
    (RETIRED_CLIP.with_name('clip-04.m4a'), 'aeafa369a6763863b44495feed8043ed29955864a1ce38e2cd0204b48f9e1aa0'),
    (RETIRED_CLIP.with_name('clip-08.m4a'), '2cafaa954a59b766f25d8fc748627249414e1dabfdbad21412c6eb4a84c72bcf'),
    (RETIRED_CLIP.with_name('clip-21.m4a'), 'b5635dbd6d6abd0ed22882e0bcba5a6e06e1496a903df5366f10b64c193818b0'),
    (RETIRED_CLIP.with_name('clip-18.m4a'), '7d21f67f0065050dbe457e3500a591ff2828562febb66f21bb4a02fa3e14d04b'),
    (RETIRED_CLIP.with_name('clip-02.m4a'), '26c4650d29d5824fe574cea509cc15353197835a63f72244b8e788248f95f653'),
    (RETIRED_CLIP.with_name('clip-09.m4a'), 'a36c57659962f30c30bbb712f8bc08bdd56552d771853a8d74e4ddda737c4ece'),
    (RETIRED_CLIP.with_name('clip-07.m4a'), '1ed0cea91064a98c47e81cb524bf8d58cda8456bcacb91a668c9f8d14aa320ef'),
)
# The term selector update has one reviewed pair of deployments. As a last
# resort only, check these exact third copies in previously stripped builds.
# The hashes came from the read-only inventory of the catalogue's fixed paths.
TERM_BASELINE = ('previous-5ca57d7ddde1b7dbed35dd7d653395d149eae18d-52579949467-1', SPRING_BASELINE[0])
TERM_IMAGES = (
    (RETIRED_CLIP.with_name('m2-q14.png'), 'ad8478ba880e8dfcca3f2c2fb203d0d65247ec330b11121115345329bb99def4'),
    (RETIRED_CLIP.with_name('m2-q12.png'), 'fbf5cb0c3b9ece3cf8e2d919951c4828dcaee3765f32f5f0a451cc82eea88186'),
    (RETIRED_CLIP.with_name('m2-q13.png'), 'c059377a335bf89df2e2a0f290ddac871a4917a7d883dbb851c151ff77cd7bfd'),
    (RETIRED_CLIP.with_name('m2-q09.png'), '5d68f77ee4b8fcb173f6daae4e5e89c5aa134bbcd32c728bafe6f5d8020df33e'),
    (RETIRED_CLIP.with_name('m1-q26.png'), '904f3abf424702253d215efef0ce461e3d49d58119d6ac2026a22db796044f3a'),
    (RETIRED_CLIP.with_name('m1-q25.png'), '1c24444d8a7933bb57a69a9c76f4833eebbdf5bb7331cf5925304270eef5c561'),
    (RETIRED_CLIP.with_name('m2-q15.png'), '227d7bdf9186df66658df9bfd165ef8c1ea4cba8cc5340145ca6103303c23bd4'),
    (RETIRED_CLIP.with_name('m2-q10.png'), 'f15c5783b3b730334b23b1b48ad849d37fa6a332588258a983535f8f1cee75c0'),
    (RETIRED_CLIP.with_name('m2-q08.png'), 'ff511be5378f815af9bebc638c214643fa2fd21cbd3b1e2edb11b8c9d5c23b8a'),
    (RETIRED_CLIP.with_name('m2-q11.png'), 'fc624420fce99cd1c6a176af01be0022b24836ff2e2d106e2c9f3151b74cd877'),
    (RETIRED_CLIP.with_name('m1-q30.png'), 'c8a010f01f24236cf7bec3ff98f7fb5ad662c48c1cd1d684468238ca8233ae85'),
    (RETIRED_CLIP.with_name('m1-q21.png'), '9a617f5b4b88f80929dcb44c227b38ee36006a10ca91d0782087b8dfb115bcd2'),
    (RETIRED_CLIP.with_name('m1-q19.png'), '24084d3feffcdafbc0bca7a6c21539bb14f5e214222230b01bfe2296f8ab0212'),
    (RETIRED_CLIP.with_name('m2-q05.png'), '05a55c1b23d3a408afb51eda496ef9a698d11307532f9a439e1c3b52198a8274'),
)
# New six-lower question bank. The read-only inventory confirmed three
# remaining pins from the preceding rollout and these additional images.
# Keep the same stripped release list, device and three-copy checks.
EDITION_BASELINE = ('previous-4e791c6b2b975275cc3a642e7128541206ecdf9b-52588180059-1', TERM_BASELINE[0])
EDITION_IMAGES = (
    *TERM_IMAGES[-3:],
    (RETIRED_CLIP.with_name('m1-q28.png'), '75bab28dc672575392c5767a640fbbad1486cb99432a7e5032677517c9ce3f84'),
    (RETIRED_CLIP.with_name('m1-q23.png'), '0fde822dea073be0afc2c608b893ceb795cf77a9ca5d3bf32f52654a587d24a5'),
    (RETIRED_CLIP.with_name('m2-q01.png'), '3dc0a31455c2212b594a5dc6055452d9b8371e89694de310cd9ad446ae08d6ec'),
    (RETIRED_CLIP.with_name('m1-q20.png'), 'cf8b23004e0408183f5f3175b90c9646cee3e430264c9509d18b99a2888c82da'),
    (RETIRED_CLIP.with_name('m1-q27.png'), 'a9f434270de49d2e3b07eb6098b1fd6583b7d7748b989d4c8f2580bb058635e1'),
    (RETIRED_CLIP.with_name('m2-q06.png'), '86d6c8ec225975e3bb15146a57bb4ba1876f98d6cdd7bb5b5140010912b79903'),
    (RETIRED_CLIP.with_name('m1-q13.png'), '6b5178e5ddb26c8d9fb693d6603081c06d7be89b082ef06de4987000ad02166d'),
    (RETIRED_CLIP.with_name('m1-q32.png'), '1a5d2122bfb5d6a0a773555517bdbe5bcb9117d24f3a340686d9f9dd26331963'),
    (RETIRED_CLIP.with_name('m1-q24.png'), '1c2013b630c7a3272c948e0325cd8245a861f554c62c5030f31d18bfafe9928c'),
    (RETIRED_CLIP.with_name('m1-q29.png'), 'd45f683ea86afe2bc76ed98b02fae6b05e952222adfe4f2a3852bcab895f765a'),
    (RETIRED_CLIP.with_name('m2-q03.png'), 'fd24c7e42e60a75a8bb7617129385040da7f2035ac0f70a1f120134ac868d71d'),
    (RETIRED_CLIP.with_name('m1-q14.png'), 'b6b232a099953bf421043b54c0967ab4749d9d6ae13bfa3d66896a1d2c8cf11c'),
    (RETIRED_CLIP.with_name('m2-q04.png'), '248b737cb4bbe7a0db25160dfea051bb5ea3feb6332dcf87de1e04c9774a6d2b'),
    (RETIRED_CLIP.with_name('m1-q16.png'), '8842872bd2a601be4f09b5cd7c07fde2005bbf18cfbcbbc3cd37d41e55854c17'),
    (RETIRED_CLIP.with_name('m1-q15.png'), '2d3a8a9fdd7f999f9ceb6c8f68a3caa29a6e0a1e6696a2a5458b13c6ab0f6ca7'),
    (RETIRED_CLIP.with_name('m1-q04.png'), 'eb4c767fd172669d0086a3c124c8501691a2f54374134033a060cf3c4a4f4f09'),
    (RETIRED_CLIP.with_name('m2-q07.png'), 'dddc67328f34d0793a8fd71f689d006ccd8f3111e49f1c38ad9a056951077ebf'),
    (RETIRED_CLIP.with_name('m1-q18.png'), '9debf49668f3f6e8659915651c0d0a55bb9f242175e647b2ea10e45c2c6e1751'),
    (RETIRED_CLIP.with_name('m1-q12.png'), 'f5d0e6f969ff497feeae72eb02eaf9397edcbfbe960be062acefa9df51801d07'),
    (RETIRED_CLIP.with_name('m1-q31.png'), 'eb9ddde46f6c4f8629dad8ef41b258c395ec296b0cd6d87f559b16b99baed9ec'),
)
# Six-lower English may reuse only the previously reviewed image fingerprints.
ENGLISH_BASELINE = ('previous-ad3982104b3f576062d767da657d3ae8bd59e529-52610638159-1', EDITION_BASELINE[0])
ENGLISH_IMAGES = EDITION_IMAGES
# The revised finals follow the successful English term deployment. None of these
# stripped versions joins the general duplicate walk. Keep the actual pair
# independently pinned so a future release cannot inherit this fallback.
COVERAGE_BASELINE = ('previous-11576d5585f47c964faa0b399908a4e9f98ef370-52695945541-1',
                     'previous-34b642771161ccec045eba38f921bd3e888860b7-52689113528-1')
# Only this audited release may retire the generated 52-paper print cache.
# The old app metadata describes the build moved aside by 7bad5a9.
PRINT_BASELINE = ('previous-9dfe432628cc8d04a963e15918e2a21bef624f58-53113702855-1',
                  'previous-7bad5a9451588cfd67b63cdbd25fb2355ad90669-53109082967-1')
PRINT_COMMIT = '4355090f583b894517e1e3fb44ebca7a1cf76be7'
PRINT_MANIFEST = '9635cefd1d58d81a01d9ec57bd6b2717a58dac002e1b4d0a66ac17b60db9660b'
PRINT_OWNER = 1000
PRINT_FONT = (Path('scripts/print-font/SchoolPrint.woff'),
              'e87db3ba7e49c37124fe6c4cce330029b27c5756773b3cdfd019ec6718312a59')
PRINT_HEADER = b'{"version":1,"algorithm":"X25519-HKDF-SHA256+A256GCM",'
PRINT_DUPLICATES = ('previous-4355090f583b894517e1e3fb44ebca7a1cf76be7-53041095631-1',
                    'previous-e59439b035269331b3d84441470856453bd20349-53036844860-1',
                    'previous-83592730d3d6fff37ff656bb0df384977ba0b3ba-53028434555-1',
                    'previous-f58592918f1ce477a16a5183d1ea645e282aa0ce-53021354614-1',
                    'previous-7654a6f44172747e077bb8a0a99f80380efade14-53011119138-1', *COVERAGE_BASELINE)
ATLAS_PREDECESSOR = 'previous-5ef3149268356d9350e2aec255c9f1c191fbde48-52615672272-1'
COVERAGE_RETIRED = (ATLAS_PREDECESSOR, ENGLISH_BASELINE[0], EDITION_BASELINE[0], TERM_BASELINE[0], SPRING_BASELINE[0],
                    DIRECTORY_BASELINE, SECTION_RELEASE_BASELINE)
REVIEW_BOOKLETS = (SPRING_BASELINE[0], TERM_BASELINE[0], EDITION_BASELINE[0], ENGLISH_BASELINE[0], ATLAS_PREDECESSOR, COVERAGE_BASELINE[1])
COVERAGE_MEDIA = (
    (RETIRED_CLIP.with_name('continuous.m4a'), 'c0ee75fde0a4facd6f3436dea5e39effa8d19d80586b8aa47248307d9a9d89a3'),
    (RETIRED_CLIP.with_name('clip-19.m4a'), '0a4b227affd958b4591288128f642c4ea74cadcf7b5e88ecc2a188c032e4e514'),
    (RETIRED_CLIP.with_name('clip-26.m4a'), '0231a9b57a9e828067ae0f0b12c65f1ccb5dd5cf60ea672c669fa58ea90cbd83'),
    (RETIRED_CLIP.with_name('m1-q04.png'), 'eb4c767fd172669d0086a3c124c8501691a2f54374134033a060cf3c4a4f4f09'),
    (RETIRED_CLIP.with_name('m2-q07.png'), 'dddc67328f34d0793a8fd71f689d006ccd8f3111e49f1c38ad9a056951077ebf'),
    (RETIRED_CLIP.with_name('m1-q18.png'), '9debf49668f3f6e8659915651c0d0a55bb9f242175e647b2ea10e45c2c6e1751'),
    (RETIRED_CLIP.with_name('m1-q12.png'), 'f5d0e6f969ff497feeae72eb02eaf9397edcbfbe960be062acefa9df51801d07'),
    (RETIRED_CLIP.with_name('m1-q31.png'), 'eb9ddde46f6c4f8629dad8ef41b258c395ec296b0cd6d87f559b16b99baed9ec'),
    (RETIRED_CLIP.with_name('m2-q02.png'), '89a3f538cd44c6407b17e8db7c14f6705d2a42b3bc9effcad7a6c69e46935aa4'),
    (RETIRED_CLIP.with_name('m1-q11.png'), '7fb7dbba9c76aad3e0e54390e6a57b157083a3b671e00c11595978acc41333f9'),
    (RETIRED_CLIP.with_name('m1-q07.png'), 'e6794a1ec8eb9e60d968ca3d37e3c8d0a20da7917207ccbdb8d88a5753f67040'),
    (RETIRED_CLIP.with_name('m1-q10.png'), '0ac2029a3cc87201951f40e6a3b5b56d2bf03c4b70ee38213567055239f881af'),
    (RETIRED_CLIP.with_name('m1-q08.png'), '23fb51d1a8b076a1f4412a919fd69e37e93223b0048e43eb84fbeba0fdde4116'),
    (RETIRED_CLIP.with_name('m1-q06.png'), '0e9b330490fc54dfe09fb64bdff056c8a81372619dab4af71561f19fe7e4d40b'),
    (RETIRED_CLIP.with_name('m1-q03.png'), '249083640f8c6a8d1a9af0dad9db009b9ecb99895b50858287d07450aa552084'),
    (RETIRED_CLIP.with_name('m1-q17.png'), 'cd8b33905a74e740d4c802b8bc62a5683124233008b2d877a98bd55ea018b396'),
    (RETIRED_CLIP.with_name('clip-27.m4a'), 'eb9a3173f5602dc0c9c1d5ae9281640edccf037d0e9155ced52ff584a5e7c8fb'),
    (RETIRED_CLIP.with_name('m1-q05.png'), '32061144c33a3fb05bd5d9add7de6f85ac5b88dad5de745fd4f99bf34a4693b7'),
    (RETIRED_CLIP.with_name('m1-q02.png'), '0939ea65c1a6c0a225ab9cc76aded74b758608a187c4f40e5d6483802213f15a'),
    (RETIRED_CLIP.with_name('m1-q01.png'), '8751691cf0a133847cdbdc5c2aa3f4a986e9d992db716fbb814768d21c3ada82'),
    (RETIRED_CLIP.with_name('clip-17.m4a'), '696d4123d5f5d24c5eda61d35c2b60c416f025f71abfe4aabf197fc51b16a9be'),
    (RETIRED_CLIP.with_name('clip-16.m4a'), 'c2cf268ca01a16f76e5fb21dcb9fb4e853599deb692d6c396cb7702bb62c0b21'),
    (RETIRED_CLIP.with_name('clip-24.m4a'), '1e7d612baa33803070c044a62b3a907ed61e74f8585d418692a15955de0c8488'),
    (RETIRED_CLIP.with_name('clip-13.m4a'), '65e6c6d95dfd014d3dc30418b7a701e8a3b5a2d7d18b687884577454ddbccfff'),
    (RETIRED_CLIP.with_name('clip-25.m4a'), 'db45f765085002cb55d3c29f0c835966222a9ebf5c7401c214bbb69f41d9e18e'),
    (RETIRED_CLIP.with_name('clip-18.m4a'), '7d21f67f0065050dbe457e3500a591ff2828562febb66f21bb4a02fa3e14d04b'),
)
# Previously pinned paths, only for the seven stripped builds above.
REVIEW_EXTRA = tuple(pair for pair in dict.fromkeys((*TERM_IMAGES, *EDITION_IMAGES, *DIRECTORY_CLIPS))
                     if pair not in COVERAGE_MEDIA)
TARGET_FREE = 5 * 1024**3 + 64 * 1024**2
BUILD_HEADROOM = 4 * 1024**3
UNMEASURED_UPLOAD_MARGIN = 256 * 1024**2
TRANSFER_HEADROOM = 64 * 1024**2
# Post-build playback staging shrinks the measured upload. The independent
# archive preflight still budgets 4819 MiB for the largest retained stage.
# Leave 16 MiB between the two checks for concurrent filesystem activity.
ARCHIVE_PREFLIGHT_FLOOR = (4819 + 16) * 1024**2
# A complete staged-playback.json binds all 300 public paths, lengths and
# content digests. A partial, changed or missing plan keeps the original floor.
PLAYBACK_PLAN = "d963c15042a7c5fcfc75b60f4d5b9c4b0ef0027efb0d8bb4a4dcf373e3f1ae4f"
PLAYBACK_BYTES = 205886974
BASE_MEDIA_PLAN = '839c80a0a8b7b3908a6f347a0165fc27f3bad48ca01b52aa593084eb57e5c7dd'
MEDIA_PLAN = '265655a73ce6eba62fbbfedcc1d2cfa082250b840e9c90fbacf24cd7983dbf0a'
MEDIA_PLANS = (BASE_MEDIA_PLAN, MEDIA_PLAN)
# Only the files present in the old archives. Never deduct the new MP3s.
MEDIA_BYTES = 539187949
# The four historical uploads also included 99 redundant authoring MP3s.
# release_payload omits them when they match the public copies. Only the
# historical estimate changes. The measured checkout always takes precedence.
AUTHORING_BYTES = 71288626
DIRECTORY_FLAGS = os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW
FILE_FLAGS = os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK
DUPLICATE_ROOTS = ('src', 'content', 'public', 'scripts')
# Only the checked-in static exercise catalogue, never the audio directory,
# uploads, generated records, or an alternate edition of the catalogue.
COURSE_INDEX = Path('src/data/listening/yiben-grade-6.json')
COURSE_INDEX_DIGEST = '0be2bbaa41e385cc0bbd7d48e33609447af2e881d22371be138f0914e33dd8c9'


class SpaceError(ValueError):
    def __init__(self, message, **metrics):
        super().__init__(message); self.metrics = metrics


class InsufficientCapacity(SpaceError):
    """The verified candidates alone would not leave enough build space."""


def require(condition, message, **metrics):
    if not condition:
        raise SpaceError(message, **metrics)


def no_links(path):
    path = Path(path)
    require(path.is_absolute() and '..' not in path.parts, 'Expected a fixed absolute path')
    require(all(not entry.is_symlink() for entry in (path, *path.parents)), 'Symbolic-link parent rejected')


def identity(info):
    return (info.st_dev, info.st_ino, info.st_mode, info.st_uid, info.st_gid,
            info.st_nlink, info.st_size, info.st_mtime_ns, info.st_ctime_ns)


def read_regular(path, private=False):
    no_links(path.parent)
    descriptor = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(descriptor, 'rb') as incoming:
        before = os.fstat(incoming.fileno())
        require(stat.S_ISREG(before.st_mode) and before.st_nlink == 1 and before.st_size <= 65536,
                'Expected bounded regular release metadata')
        if private:
            require(before.st_uid == os.geteuid() and stat.S_IMODE(before.st_mode) & 0o077 == 0,
                    'Release receipt must retain private ownership and permissions')
        raw = incoming.read(65537)
        require(len(raw) <= 65536 and identity(os.fstat(incoming.fileno())) == identity(before),
                'Release metadata changed while reading')
    return raw


def build_id(directory):
    no_links(directory / '.next')
    value = read_regular(directory / '.next/BUILD_ID').decode().strip()
    require(value and len(value) <= 128, 'Invalid release build identity')
    return value


def assert_inactive(directory):
    resolved = directory.resolve()
    for process in Path('/proc').iterdir():
        if not process.name.isdigit() or int(process.name) == os.getpid():
            continue
        try:
            cwd = (process / 'cwd').resolve(strict=True)
            require(not cwd.is_relative_to(resolved), 'A process still uses the reviewed rollback')
            command = (process / 'cmdline').read_bytes()
            require(os.fsencode(str(resolved) + '/') not in command and os.fsencode(str(resolved)) not in command.split(b'\0'),
                    'A worker still references the reviewed rollback')
        except (FileNotFoundError, PermissionError, ProcessLookupError):
            continue


def coverage_retired(name):
    return (PROTECTED, OLDER) == COVERAGE_BASELINE and name in COVERAGE_RETIRED and name not in (PROTECTED, OLDER)


def print_duplicates():
    return PRINT_DUPLICATES if (PROTECTED, OLDER) == PRINT_BASELINE else ()


def validate_layout(live, releases, backups, older_release=OLDER):
    prior_spring_release = (PROTECTED, OLDER) == SPRING_BASELINE and older_release == SECTION_RELEASE_BASELINE
    require(older_release in (OLDER, *DUPLICATE_RELEASES, *print_duplicates()) or prior_spring_release or
            coverage_retired(older_release), 'Unknown older release')
    for directory in (live, releases, backups, releases / PROTECTED, releases / older_release):
        no_links(directory)
        require(directory.is_dir(), 'Required intact release directory is unavailable')
    protected, older = releases / PROTECTED, releases / older_release
    require(live.resolve() not in (protected.resolve(), older.resolve()) and protected.resolve() != older.resolve(),
            'Live and protected rollback identities must remain distinct')
    device = live.stat().st_dev
    require(releases.stat().st_dev == protected.stat().st_dev == older.stat().st_dev == device,
            'Release paths must remain on the same root filesystem')
    metadata = json.loads(read_regular(live / 'release-metadata.json'))
    current_build = build_id(live)
    require(isinstance(metadata, dict) and metadata.get('commit') == COMMIT and metadata.get('buildId') == current_build,
            'Current release commit or build identity differs')
    for release, directory in ((PROTECTED, protected), (older_release, older)):
        receipt = json.loads(read_regular(backups / ('before-main-' + release.removeprefix('previous-')) / 'receipt.json', private=True))
        require(isinstance(receipt, dict) and receipt.get('status') == 'deployed' and
                receipt.get('commit') == release.removeprefix('previous-').split('-')[0] and
                receipt.get('previousDirectory') == str(directory) and receipt.get('oldBuildId') == build_id(directory),
                'Reviewed rollback receipt or build identity differs')
        if release == PROTECTED:
            require(receipt.get('commit') == COMMIT and receipt.get('newBuildId') == current_build,
                    'Latest successful release receipt does not match the current application')
        if release in print_duplicates():
            require(not os.path.lexists(directory / 'node_modules') and os.listdir(directory / '.next') == ['BUILD_ID'],
                    'An additional duplicate source must already be stripped')
        assert_inactive(directory)
    return device


def scan_generated(path, device):
    """Never traverse links, mounted subtrees or special runtime files."""
    no_links(path)
    require(path.exists(), 'Planned generated tree disappeared')
    result = {}
    pending = [path]
    while pending:
        entry = pending.pop()
        info = entry.lstat()
        require(info.st_dev == device and (stat.S_ISDIR(info.st_mode) or stat.S_ISREG(info.st_mode) or stat.S_ISLNK(info.st_mode)),
                'Cross-filesystem or special generated entry rejected')
        result[entry.relative_to(path).as_posix()] = identity(info)
        if stat.S_ISDIR(info.st_mode):
            pending.extend(entry.iterdir())
    return result


def failed_stage_present(releases, backups=BACKUPS):
    # A completed move retains an archive pointer at the previous path. It is
    # never a failed checkout eligible for further cleanup.
    stage = releases / FAILED_STAGE
    if PROTECTED != FAILED_BASELINE or not os.path.lexists(stage):
        return False
    if stage.is_symlink():
        archive = backups.parent / 'failed-release-archives' / FAILED_STAGE
        no_links(archive)
        require(stage.readlink() == archive and archive.is_dir(), 'Unexpected failed archive link')
        receipt = json.loads(read_regular(archive.with_suffix('.json'), private=True))
        require(isinstance(receipt, dict) and receipt.get('release') == FAILED_STAGE and
                re.fullmatch('[0-9a-f]{64}', str(receipt.get('sha256', ''))),
                'Expected the verified failed archive receipt')
        return False
    return True


def verify_failed_stage(live, releases, backups, device):
    stage = releases / FAILED_STAGE
    previous = releases / ('previous-' + FAILED_STAGE)
    no_links(stage)
    require(failed_stage_present(releases, backups) and stage.is_dir() and stage.stat().st_dev == device and
            not os.path.lexists(previous), 'Unexpected failed release layout')
    roots = (stage, live, releases / PROTECTED, releases / OLDER)
    require(len({identity(root.stat())[:2] for root in roots}) == len(roots), 'Failed stage aliases a retained release')
    receipt = json.loads(read_regular(backups / ('before-main-' + FAILED_STAGE) / 'receipt.json', private=True))
    metadata = json.loads(read_regular(stage / 'release-metadata.json'))
    commit = FAILED_STAGE.split('-')[0]
    old, new = build_id(live), build_id(stage)
    retry_rollback = FAILED_STAGE == SECTION_ROLLBACK and PROTECTED == SECTION_RELEASE_BASELINE
    require(isinstance(receipt, dict) and receipt.get('status') == ('rolled-back' if retry_rollback else 'preparation-failed') and
            (not retry_rollback or receipt.get('databaseRestorePerformed') is False) and
            receipt.get('release') == FAILED_STAGE and receipt.get('commit') == commit and
            receipt.get('previousDirectory') == str(previous) and old != new and
            receipt.get('oldBuildId') == old and receipt.get('newBuildId') == new and
            isinstance(metadata, dict) and metadata.get('commit') == commit and metadata.get('buildId') == new,
            'Failed preflight receipt or build identity differs')
    assert_inactive(stage)


def verify_directory_stage(live, releases, backups, device, release, *, spring_booklets=False):
    baseline = (PROTECTED, OLDER) == SPRING_BASELINE if spring_booklets else PROTECTED == DIRECTORY_BASELINE
    require(baseline and release in DIRECTORY_STAGES,
            'Unknown historical preflight for this baseline')
    status, which, previous_commit = DIRECTORY_STAGES[release]
    previous_pair = (OLDER, SECTION_RELEASE_BASELINE) if spring_booklets else (PROTECTED, OLDER)
    prior = releases / previous_pair[0 if which == 'protected' else 1]
    if spring_booklets:
        require(validate_layout(live, releases, backups, prior.name) == device, 'Changed previous build')
    stage = releases / release
    no_links(stage)
    previous = releases / ('previous-' + release)
    require(stage.is_dir() and stage.stat().st_dev == device and not os.path.lexists(previous)
            and not os.path.lexists(stage / 'node_modules') and os.listdir(stage / '.next') == ['BUILD_ID']
            and len({root.stat().st_ino for root in (stage, live, releases / PROTECTED, releases / OLDER)}) == 4,
            'Expected a distinct, stripped failed preflight')
    old = json.loads(read_regular(prior / 'release-metadata.json'))
    new = json.loads(read_regular(stage / 'release-metadata.json'))
    receipt = json.loads(read_regular(backups / ('before-main-' + release) / 'receipt.json', private=True))
    require(old.get('commit') == previous_commit and old.get('buildId') == build_id(prior)
            and new.get('commit') == release.split('-')[0] and new.get('buildId') == build_id(stage)
            and old['buildId'] != new['buildId'] and receipt.get('status') == status
            and (status != 'rolled-back' or receipt.get('databaseRestorePerformed') is False)
            and receipt.get('commit') == new['commit'] and receipt.get('release') == release
            and receipt.get('previousDirectory') == str(previous)
            and receipt.get('oldBuildId') == old['buildId'] and receipt.get('newBuildId') == new['buildId'],
            'Historical preflight receipt or build identity differs')
    assert_inactive(stage)


def print_cache_spec(older):
    metadata = json.loads(read_regular(older / 'release-metadata.json'))
    require(isinstance(metadata, dict) and metadata.get('commit') == PRINT_COMMIT and metadata.get('buildId') == build_id(older),
            'Unexpected historical math print build')
    raw = read_regular(older / 'src/data/math-final-choice-print.json')
    require(hashlib.sha256(raw).hexdigest() == PRINT_MANIFEST, 'Historical math print manifest changed')
    manifest = json.loads(raw)
    papers = manifest['papers']
    require([p['number'] for p in papers] == list(range(1, 53)), 'Unexpected historical print count')
    # The fourth asset holds source questions and must stay in the retired build.
    require([a['id'] for a in manifest['assets']] == [
        'math-choice-print-student', 'math-choice-print-answers', 'math-choice-print-pack', 'math-source-assessment'
    ], 'Unexpected historical print or assessment assets')
    assets = manifest['assets'][:3]
    for paper in papers:
        assets.extend(paper['files'].values())
    expected = {f'math-choice-paper-{n}-{kind}' for n in range(7, 53) for kind in ('student', 'answers')}
    expected.update(('math-choice-print-student', 'math-choice-print-answers', 'math-choice-print-pack'))
    require(len(assets) == len(expected) and {a['id'] for a in assets} == expected,
            'Unexpected historical print assets')
    return [asset['id'] + (f'-{i}' if i > 1 else '') + '.encrypted.json'
            for asset in assets for i in range(1, asset['parts'] + 1)]


def retired_print_files(older, device):
    """Only build-time PDF exports. Never include original math-final-* materials or grading data."""
    if ((PROTECTED, OLDER) != PRINT_BASELINE or older.name != OLDER or
            not os.path.lexists(older / 'src/data/math-final-choice-print.json')):
        return []
    folder = older / 'content/grade-six-reviews'
    parent = open_directory(folder)
    try:
        require(os.fstat(parent).st_dev == device, 'Unexpected historical print filesystem')
        files = []
        for name in print_cache_spec(older):
            try:
                descriptor = os.open(name, FILE_FLAGS, dir_fd=parent)
            except FileNotFoundError:
                continue  # A retry may have reached the measured target partway through.
            with os.fdopen(descriptor, 'rb') as stream:
                info = os.fstat(descriptor)
                require(stat.S_ISREG(info.st_mode) and info.st_dev == device and info.st_nlink == 1
                        and info.st_uid == PRINT_OWNER and stat.S_IMODE(info.st_mode) == 0o600
                        and 0 < info.st_size <= 8 * 1024**2 and stream.read(len(PRINT_HEADER)) == PRINT_HEADER,
                        'Unexpected historical math print output')
                files.append(('older-choice-print', folder / name, {'.': identity(info)}))
        return files
    finally:
        os.close(parent)


def remove_print_file(older, path, expected):
    require((PROTECTED, OLDER) == PRINT_BASELINE and older.name == OLDER
            and not os.path.lexists(older / 'node_modules') and os.listdir(older / '.next') == ['BUILD_ID']
            and path.parent == older / 'content/grade-six-reviews' and path.name in print_cache_spec(older),
            'Old generated print no longer eligible')
    parent = open_directory(path.parent)
    try:
        require(identity(os.stat(path.name, dir_fd=parent, follow_symlinks=False)) == expected,
                'Old generated print changed before removal')
        os.unlink(path.name, dir_fd=parent)
    finally:
        os.close(parent)


def deletion_plan(live, releases, device, include_failed=False):
    older = releases / OLDER
    candidates = []
    # Only the diagnosed older rollback's named Next output namespaces. An
    # arbitrary similarly named directory without a build marker is retained.
    for generated in sorted(older.iterdir()):
        if not generated.name.startswith(('.next-before-', '.next-failed-', '.next-english-')):
            continue
        no_links(generated)
        if not generated.is_dir():
            continue
        evidence = False
        for name in ('BUILD_ID', 'build-manifest.json', 'routes-manifest.json'):
            marker = generated / name
            if os.path.lexists(marker):
                no_links(marker)
                info = marker.lstat()
                require(stat.S_ISREG(info.st_mode) and info.st_dev == device and info.st_size > 0,
                        'Unexpected compiled-output marker')
                evidence = True
        if evidence:
            candidates.append(('older-extra-next-generated', generated))
    versions = [('older', older)]
    if include_failed:
        versions.append(('failed-stage', releases / FAILED_STAGE))
    for label, version in versions:
        modules = version / 'node_modules'
        if os.path.lexists(modules):
            require(modules.is_dir() and not modules.is_symlink(), 'Obsolete dependencies must be a real directory')
            candidates.append((label + '-node-modules', modules))
        generated = version / '.next'
        no_links(generated)
        for child in sorted(generated.iterdir()):
            if child.name != 'BUILD_ID':
                candidates.append((label + '-next-generated', child))
    webpack = live / '.next/cache/webpack'
    if os.path.lexists(webpack):
        require(webpack.is_dir() and not webpack.is_symlink(), 'Live webpack cache must be a real directory')
        candidates.append(('live-webpack-cache', webpack))
    plan = [(label, path, scan_generated(path, device)) for label, path in candidates]
    return plan + retired_print_files(older, device)


# Offline curriculum authoring tools and their guides. As for the verification scripts,
# both retained copies must be independent and byte-identical to the older
# copy. Never include deployment, migration, configuration or backup tools.
AUTHORING_TOOLS = frozenset({
    'build-grade6-bank-native.mjs', 'draft-grade6-bank-native.py',
    'grade6-bank-detailed-authoring.mjs', 'grade6-bank-native-authoring.mjs',
    'inspect-grade6-bank-detailed.mjs', 'review-grade6-bank-detailed.mjs',
    'import-grade6-bank.mjs', 'import-math-question-bank.mjs',
    'import-national-day-math.py', 'import-national-day-english.py',
    'import-national-day-english-practice.mjs', 'import-yiben-grade6-listening.py',
    'import-chinese-six.py', 'import-grammar-500.mjs', 'import-grammar-tense-500.py',
    'prepare-grade6-native-ui-preview.mjs', 'build-english-six-reader-layouts.py',
    'complete-english-six-pdfs.py', 'audit-english-six-content.py',
    'english_six_quality_review.py', 'inspect-english-six-dictation-images.py',
    'CHINESE-SIX.md', 'ENGLISH-SIX.md', 'ENGLISH-SIX-QUALITY.md', 'GRADE6-NATIVE.md',
    'download_atlantic_library_pdfs.mjs', 'audit_atlantic_library_pdfs.mjs',
    'extract_the_week_articles.py', 'download_links_from_pages.mjs', 'download_allowed_files.py',
    'print_urls_to_pdf.mjs', 'finish-english-six.py', 'prepare-english-six-knowledge.py',
    'fix_english_audio.py', 'generate_review_audio.mjs', 'synthesize_audio_jobs.py',
    'english-practice-browser-utils.mjs', 'english-six-reader-practice-fixture.mjs',
    'english-six-organization-browser-checks.mjs', 'grade6-bank-test-utils.mjs',
})


def duplicate_allowed(relative):
    parts = relative.parts
    if not parts or parts[0] not in DUPLICATE_ROOTS:
        return False
    if parts[0] == 'scripts':
        if len(parts) != 2 or not (parts[1] in AUTHORING_TOOLS or
                                   re.fullmatch(r'(?:test|check|audit|verify)-[a-z0-9-]+\.mjs', parts[1])):
            return False
    if any(part.startswith('.env') or part in ('.data', 'uploads', 'media') for part in parts):
        return False
    # Only a third obsolete listening copy may be pruned. The same nofollow,
    # single-link checks require two independent real retained media files.
    if 'listening' in parts and parts[:2] != ('public', 'listening'):
        return False
    if parts[:2] in (('content', 'english-six'), ('content', 'toefl-listening')):
        return False
    name = relative.name.lower()
    # This checked-in question catalogue is course content. Release and backup
    # manifests retain the existing exclusion, even if their contents match.
    course_catalogue = parts == ('content', 'grade6-bank', 'manifest.json')
    if ('manifest' in name and not course_catalogue) or 'receipt' in name or name in ('build_id', 'release-metadata.json'):
        return False
    if '.enc' in (suffix.lower() for suffix in relative.suffixes) or name.endswith('.enc'):
        if not name.endswith('.enc') or parts[:4] not in (
                ('content', 'grade6-bank', 'sealed', 'private'),
                ('content', 'chinese-six', 'sealed', 'pages')):
            return False
    return not set(suffix.lower() for suffix in relative.suffixes).intersection(
        ('.db', '.sqlite', '.sqlite3', '.sql', '.dump', '.backup', '.bak', '.zip', '.tar',
         '.gz', '.xz', '.bz2', '.zst', '.tgz', '.7z', '.rar', '.lzma', '.db-wal', '.db-shm'))


def open_directory(path):
    descriptor = os.open('/', DIRECTORY_FLAGS)
    try:
        for part in path.parts[1:]:
            child = os.open(part, DIRECTORY_FLAGS, dir_fd=descriptor)
            os.close(descriptor); descriptor = child
        return descriptor
    except BaseException:
        os.close(descriptor); raise


def inspect_duplicate(paths, device, expected=None, remove=False):
    """Hold three nofollow file/parent descriptors through the final unlink."""
    parents, descriptors, signatures, hashes, allocated = [], [], [], [], 0
    try:
        for path in paths:
            parent = open_directory(path.parent); parents.append(parent)
            descriptor = os.open(path.name, FILE_FLAGS, dir_fd=parent); descriptors.append(descriptor)
            info = os.fstat(descriptor)
            require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and info.st_dev == device,
                    'Duplicate copy must remain a regular single-link root-filesystem file')
            signatures.append(identity(info))
            if len(descriptors) == 1:
                allocated = info.st_blocks * 512
        require(len({row[:2] for row in signatures}) == 3, 'Duplicate copies must be independent files')
        require(len({row[6] for row in signatures}) == 1, 'Independent copies differ in size')
        if expected:
            require(signatures == expected['signatures'], 'Duplicate file identity changed; remaining copies retained')
        for descriptor in descriptors:
            with os.fdopen(os.dup(descriptor), 'rb') as incoming:
                checksum = hashlib.sha256()
                while chunk := incoming.read(1024 * 1024):
                    checksum.update(chunk)
                hashes.append(checksum.hexdigest())
        require(len(set(hashes)) == 1 and (not expected or hashes[0] == expected['sha256']),
                'Independent copies differ in bytes; remaining copies retained')
        for path, parent, descriptor, signature in zip(paths, parents, descriptors, signatures):
            require(identity(os.fstat(descriptor)) == signature and
                    identity(os.stat(path.name, dir_fd=parent, follow_symlinks=False)) == signature,
                    'Duplicate copy changed during verification; remaining copies retained')
        if remove:
            os.unlink(paths[0].name, dir_fd=parents[0])
        return {'paths': paths, 'signatures': signatures, 'sha256': hashes[0], 'allocated': allocated}
    finally:
        for descriptor in descriptors + parents:
            os.close(descriptor)


def stripped_print_release(directory):
    # OLDER qualifies only after the generated trees have actually been
    # retired. The live and newest rollback directories never qualify.
    if (PROTECTED, OLDER) != PRINT_BASELINE or directory.name not in (OLDER, *PRINT_DUPLICATES):
        return False
    no_links(directory / '.next')
    return not os.path.lexists(directory / 'node_modules') and os.listdir(directory / '.next') == ['BUILD_ID']


def stripped_audio_release(directory):
    if ((directory.name not in RETIRED_TRACK_COPIES and not coverage_retired(directory.name))
            or directory.name in (OLDER, PROTECTED)):
        return False
    no_links(directory / '.next')
    return not os.path.lexists(directory / 'node_modules') and os.listdir(directory / '.next') == ['BUILD_ID']


def duplicate_plan(live, releases, device, older_release=OLDER):
    older, protected = releases / older_release, releases / PROTECTED
    plans, skipped = [], 0
    for name in DUPLICATE_ROOTS:
        base = older / name
        if not base.is_dir() or base.is_symlink():
            continue
        for directory, directories, files in os.walk(base, followlinks=False):
            parent = Path(directory)
            directories[:] = [name for name in sorted(directories)
                              if duplicate_allowed((parent / name).relative_to(older)) and not (parent / name).is_symlink()]
            for name in sorted(files):
                path = parent / name; relative = path.relative_to(older)
                if not duplicate_allowed(relative):
                    skipped += 1; continue
                try:
                    retained = relative
                    if (older_release in AUTHORING_RELEASES and relative.parent == AUTHORING_DIR and
                            name in AUTHORING_COPIES):
                        # Both retained paths must independently pass the same
                        # no-link, single-inode and SHA-256 checks before unlink.
                        retained = Path('public/audio') / name
                    candidate = inspect_duplicate((path, live / retained, protected / retained), device)
                    if candidate['allocated'] > 0:
                        plans.append(candidate)
                except (OSError, SpaceError):
                    skipped += 1
    if older_release in (OLDER, *DUPLICATE_RELEASES):
        # Check the exact pinned path separately. Never traverse the listening
        # tree. The normal retained-copy and final identity checks still apply.
        try:
            index = inspect_duplicate(tuple(root / COURSE_INDEX for root in (older, live, protected)), device)
            if index['allocated'] and index['sha256'] == COURSE_INDEX_DIGEST:
                plans.append(index)
        except (OSError, SpaceError):
            pass
    try:
        # Check only the continuous track here. The clip is a last resort.
        if stripped_audio_release(older):
            track = inspect_duplicate(tuple(root / CONTINUOUS_TRACK for root in (older, live, protected)), device)
            if (track['allocated'] and track['sha256'] == CONTINUOUS_DIGEST
                    and len({info[2:5] for info in track['signatures']}) == 1):
                plans.append(track)
    except (OSError, SpaceError):
        skipped += 1
    return sorted(plans, key=lambda row: row['allocated'], reverse=True), skipped


def empty_source_directories(older, device):
    """Also recover empty course directories in verified stripped releases."""
    roots = ['src']
    if (PROTECTED, OLDER) == PRINT_BASELINE and (stripped_print_release(older) or stripped_audio_release(older)):
        roots.extend(('content', 'public'))
    return [item for root in roots for item in empty_branches(older, older / root, device)]


def empty_branches(older, source, device):
    if source.is_symlink() or not source.is_dir():
        return []
    plan = []

    def visit(path, descriptor):
        info = os.fstat(descriptor)
        if info.st_dev != device:
            return False
        empty = True
        with os.scandir(descriptor) as entries:
            for entry in entries:
                child = path / entry.name
                if (not entry.is_dir(follow_symlinks=False) or not duplicate_allowed(child.relative_to(older))
                        or (source.name != 'src' and (entry.name.startswith('.') or entry.name == 'listening'))):
                    empty = False
                    continue
                nested = os.open(entry.name, DIRECTORY_FLAGS, dir_fd=descriptor)
                try:
                    if not visit(child, nested):
                        empty = False
                finally:
                    os.close(nested)
        if empty and path != source:
            plan.append((path, identity(info)[:5], info.st_blocks * 512))
        return empty

    descriptor = open_directory(source)
    try:
        visit(source, descriptor)
    finally:
        os.close(descriptor)
    return plan


def verify_interrupted_seed(releases, backups, device):
    stage = releases / INTERRUPTED_SEED
    no_links(stage)
    require(stage.is_dir() and stage.stat().st_dev == device, 'Invalid interrupted seed directory')
    require(not os.path.lexists(backups / ('before-main-' + INTERRUPTED_SEED)),
            'The interrupted seed has a backup record')
    require(not any(p.name.startswith(('.env', '.next')) or
                    p.name in ('.data', 'node_modules', 'release-metadata.json') for p in stage.iterdir()),
            'The interrupted seed contains release state')
    require(hashlib.sha256(read_regular(stage / 'package.json')).hexdigest() == SEED_PACKAGE_SHA256,
            'Interrupted seed does not match the reviewed checkout')
    assert_inactive(stage)


def math_archive_savings(failed, backups, device, duplicates):
    """Count only the verified residual that the private archive can absorb."""
    archives = backups.parent / 'failed-release-archives'
    no_links(archives)
    info = archives.stat()
    require(stat.S_ISDIR(info.st_mode) and info.st_uid == os.geteuid() and
            stat.S_IMODE(info.st_mode) == 0o700 and info.st_dev != device,
            'Expected an independent private preflight archive')
    allocated = incoming = 0
    groups = {name: 0 for name in ('content', 'public', 'src')}
    for entry in [failed, *failed.rglob('*')]:
        meta = entry.lstat()
        require(meta.st_dev == device and (stat.S_ISDIR(meta.st_mode) or
                stat.S_ISLNK(meta.st_mode) or (stat.S_ISREG(meta.st_mode) and meta.st_nlink == 1)),
                'Unexpected preflight archive entry')
        if entry in duplicates:
            continue
        allocated += meta.st_blocks * 512
        size = meta.st_size if stat.S_ISREG(meta.st_mode) else 0
        budget = (size + 4095) // 4096 * 4096 + 4096
        incoming += budget
        parts = entry.relative_to(failed).parts
        if parts and parts[0] in groups:
            groups[parts[0]] += budget
    limit = 128 * 1024**2
    require(incoming <= limit or any(0 < n <= limit and incoming - n + 4096 <= limit
                                     for n in groups.values()), 'Residual exceeds reviewed archive bounds',
            residualMiB=(incoming + 1024**2 - 1) // 1024**2)
    require(shutil.disk_usage(archives).free >= 10 * 1024**3 + incoming + 2 * 1024**2,
            'Insufficient independent space for the verified residual')
    return allocated


# The only old index copies retained by compact-extension-rollback.py. They
# are not used by the current restore.py. Never compress the active manifest.
INDEX_ROOT = Path('/www/study-plan-retained-compressed')
INDEX_BASELINE = '9f722b5f027ee919a803406adbbf667e2417209a'
INDEX_COMMITS = (
    '6b7d383b45b8d2bb72df4dca9b6325e8ec55acc3',
    'ddddbe938feffb520bf3673edae51ba75872791e',
    '4d65d765912e1f9baf4553c7df5bebe9b16274eb',
    'bdc35f288531062f5abb029cd263bbd9b51d65b0',
    'e00733cfa66583481e42f2acac0b4756c29e4383',
    'f262dc6438e48d3992f1abe2d0e291ff3108b222',
    '060b04a07bc3c1e9ef4dd2d51665d4b9623b039c',
    '583e90daf9220c1f7b2859ccd3cec808659cb240',
    '668e048befdfe29b9b7fd2d89cdb43f4145bfd3a',
    'd8e3459dcb31ce3fcdd56a7e934831d7d982fb20',
    'ebcd96e84e7cbd2fe1f5722b30b4ba398e21ce38',
    '4965b74cab6699ed5cd84a9f1d22c7636a35ddb4',
    '7540ccd7cee2d07796cce61318e79d1d1be9e923',
)


def compact_old_index(folder, device):
    """Restore the old copy, including any extended attributes, with:
    xz -dk manifest.json.before-vocab.xz
    cp --attributes-only --preserve=all manifest.json.before-vocab.xz manifest.json.before-vocab

    Keep the original private ownership, permissions and both timestamps on
    the XZ file. Its decompressed bytes must still match the untouched legacy
    receipt. Never replace or rename any part of the current restoration set.
    """
    source = folder / 'manifest.json.before-vocab'
    packed = folder / (source.name + '.xz')
    no_links(folder)
    info = folder.stat()
    require(info.st_dev == device and info.st_uid == os.geteuid() and stat.S_ISDIR(info.st_mode)
            and stat.S_IMODE(info.st_mode) == 0o700, 'Unexpected private archive folder')
    require(any(re.fullmatch(commit + r'-[A-Za-z0-9_-]{1,128}', folder.name) for commit in INDEX_COMMITS),
            'Unreviewed retained archive')
    if not os.path.lexists(source):
        return 0
    require(not any(os.path.lexists(folder / name) for name in ('archive.tar.gz', 'archive.tar.xz.pending', '.verify')),
            'Archive still in transition; keep all historical metadata')

    def private(path):
        row = path.lstat()
        require(stat.S_ISREG(row.st_mode) and row.st_nlink == 1 and row.st_uid == os.geteuid()
                and row.st_dev == device and not row.st_mode & 0o077, 'Unexpected retained metadata')
        return row

    def read(path):
        row = private(path)
        require(0 < row.st_size <= 32 * 1024**2, 'Unexpected retained index size')
        with os.fdopen(os.open(path, FILE_FLAGS | os.O_NOATIME), 'rb') as stream:
            require(identity(os.fstat(stream.fileno())) == identity(row), 'Retained index changed while opening')
            raw = stream.read(row.st_size + 1)
            require(len(raw) == row.st_size and identity(os.fstat(stream.fileno())) == identity(row),
                    'Retained index changed while reading')
        return raw

    def attributes(path):
        return {name: os.getxattr(path, name, follow_symlinks=False)
                for name in os.listxattr(path, follow_symlinks=False)}

    required = {folder / name for name in ('archive.tar.xz', 'manifest.json', 'receipt.json', 'restore.py',
                                          'RESTORE_REQUIRED.txt', 'receipt.json.before-vocab', source.name)}
    before = {path: identity(private(path)) for path in required}
    receipt = json.loads(read(folder / 'receipt.json'))
    current = json.loads(read(folder / 'manifest.json'))
    require(current.get('release') == receipt.get('release') == folder.name and
            current.get('legacySchema') == 'entries-v1' and current.get('archiveFile') == 'archive.tar.xz'
            and receipt.get('restorationVerified') is True and receipt.get('files') == len(current['files']) > 0
            and current.get('archiveSha256') == receipt.get('archiveSha256')
            and re.fullmatch('[0-9a-f]{64}', str(receipt.get('archiveSha256'))), 'Retained release differs')
    del current
    old = json.loads(read(folder / 'receipt.json.before-vocab'))
    original = private(source)
    raw = read(source)
    attrs = attributes(source)
    require(old.get('manifestSha256') == hashlib.sha256(raw).hexdigest() and
            len(json.loads(raw)['entries']) == receipt['files'], 'Original index attributes or checksum differ')
    if not os.path.lexists(packed):
        with tempfile.NamedTemporaryFile(dir=folder, prefix='.legacy-index-', delete=False) as pending:
            partial = Path(pending.name)
            try:
                pending.write(lzma.compress(raw, preset=1))
                pending.flush()
                os.fchown(pending.fileno(), original.st_uid, original.st_gid)
                for name, value in attrs.items():
                    os.setxattr(pending.fileno(), name, value)
                os.fchmod(pending.fileno(), stat.S_IMODE(original.st_mode))
                os.utime(pending.fileno(), ns=(original.st_atime_ns, original.st_mtime_ns))
                os.fsync(pending.fileno())
                require(not os.path.lexists(packed), 'Unexpected historical index destination')
                partial.rename(packed)
            finally:
                partial.unlink(missing_ok=True)
    directory = open_directory(folder)
    try:
        os.fsync(directory)
        compressed = private(packed)
        decoder = lzma.LZMADecompressor(format=lzma.FORMAT_XZ, memlimit=64 * 1024**2)
        restored = decoder.decompress(read(packed), max_length=len(raw) + 1)
        require(restored == raw and decoder.eof and not decoder.unused_data and
                identity(compressed)[2:5] == identity(original)[2:5] and
                (compressed.st_mtime_ns, compressed.st_atime_ns) == (original.st_mtime_ns, original.st_atime_ns)
                and attributes(packed) == attrs and compressed.st_blocks < original.st_blocks,
                'Historical index verification failed; keep both copies')
        require(all(identity(private(path)) == expected for path, expected in before.items())
                and identity(private(packed)) == identity(compressed) and identity(os.fstat(directory))[:2] == identity(info)[:2],
                'Retained archive changed; keep both index copies')
        os.unlink(source.name, dir_fd=directory)
        os.fsync(directory)
        return (original.st_blocks - compressed.st_blocks) * 512
    finally:
        os.close(directory)


def compact_old_indexes(device, available, required):
    if COMMIT != INDEX_BASELINE or not os.path.lexists(INDEX_ROOT):
        return 0
    no_links(INDEX_ROOT)
    entries = list(INDEX_ROOT.iterdir())
    saved = 0
    for commit in INDEX_COMMITS:
        if available() >= required:
            break
        matches = [p for p in entries if re.fullmatch(commit + r'-[A-Za-z0-9_-]{1,128}', p.name)]
        require(len(matches) == 1, 'Missing or ambiguous retained release identity')
        saved += compact_old_index(matches[0], device)
    return saved


# Only previously inspected, non-runnable releases with a dedicated tree
# containing math booklet outputs. Never follow a moved archive to data.
BOOKLET_BASELINE = '3e0334daa45d9f5280ccc6c7dad7447183dd35ea'
BOOKLET_RELEASES = (
    'previous-f5221acfcf89e88a8d50f787a66041534e9a63fc-51926517172-1',
    'previous-edadacfc00aadd295b59007376f78c47a5a051e4-51922727646-1',
    'previous-c9213b31a5a12190a571513ab879f3c20a8d9c6f-51893292035-1',
    'previous-9f722b5f027ee919a803406adbbf667e2417209a-51886983754-1',
    'previous-ea6d7cca663b42f31494c8567e93bc96fc5f092a-51876640413-1',
    'previous-be827814c83395fa971e69a279eb4c28d14de010-51874221072-1',
    'previous-ffe62e8cf1c5eebaf0c8b7767b2ec0631f31e57f-52139339495-1',
    'previous-12dde7673f4e05b224f0cef4e51ff8c43648f4d1-52134146888-1',
    'previous-c599444dc2b6a2dedf386c7ece737cde84ffeb39-52124456743-1',
    'previous-d6cf437c0509e1cf9032efa161d6d824df024bd3-52057415290-1',
    'previous-ed84e58ac2401ac2ad88147add6f64ab90db68b1-52147073331-1',
    'previous-a73773775837fef3546fa4da714055f4c5944685-51870980391-1',
    'previous-5df675e3870a3dcccdd3e5108dedc1a6739e50e0-51863207270-1',
    'previous-9a0beac07fc741f55675d4e1b7a310ed84b4affa-50580252926-1',
)
BOOKLET_NAME = re.compile(r'math-final-(?:assessment|answers|original|pack|student)(?:-[2-8])?\.encrypted\.json(?:\.gz)?')


def compact_booklet(parent, name, device, *, part=False):
    """Retain the same file as a lossless gzip. Verify the full round trip before retiring the source."""
    require((name in ('part-1.encrypted.json', 'part-2.encrypted.json') if part
             else BOOKLET_NAME.fullmatch(name) and not name.endswith('.gz')), 'Unrecognized booklet')
    packed = name + '.gz'

    def read(entry):
        fd = os.open(entry, FILE_FLAGS | os.O_NOATIME, dir_fd=parent)
        with os.fdopen(fd, 'rb') as stream:
            info = os.fstat(fd)
            require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and info.st_dev == device
                    and 0 < info.st_size <= 12 * 1024**2, 'Invalid retired booklet')
            attrs = {key: os.getxattr(fd, key) for key in os.listxattr(fd)}
            raw = stream.read(info.st_size + 1)
            if entry == packed:
                os.fsync(fd)
            require(len(raw) == info.st_size and identity(os.fstat(fd)) == identity(info),
                    'Retired booklet changed while reading')
            return info, attrs, raw

    original, attrs, raw = read(name)
    if packed not in os.listdir(parent):
        blob = gzip.compress(raw, compresslevel=6, mtime=0)
        if len(blob) + 4096 >= original.st_blocks * 512:
            return 0
        # Exclusive creation, never overwrite a prior archive. An interrupted
        # write keeps the source, and any existing target must pass the same checks.
        fd = os.open(packed, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600, dir_fd=parent)
        with os.fdopen(fd, 'wb') as stream:
            stream.write(blob)
            stream.flush()
            os.fchown(fd, original.st_uid, original.st_gid)
            for key, value in attrs.items():
                os.setxattr(fd, key, value)
            os.fchmod(fd, stat.S_IMODE(original.st_mode))
            os.utime(fd, ns=(original.st_atime_ns, original.st_mtime_ns))
            os.fsync(fd)
    compressed, packed_attrs, blob = read(packed)
    os.fsync(parent)
    decoder = zlib.decompressobj(31)
    restored = decoder.decompress(blob, len(raw) + 1)
    require(restored == raw and decoder.eof and not decoder.unused_data and not decoder.unconsumed_tail
            and identity(compressed)[2:5] == identity(original)[2:5] and packed_attrs == attrs
            and (compressed.st_mtime_ns, compressed.st_atime_ns) == (original.st_mtime_ns, original.st_atime_ns)
            and compressed.st_blocks < original.st_blocks, 'Booklet reconstruction failed; keep both copies')
    for entry, expected in ((packed, compressed), (name, original)):
        require(identity(os.stat(entry, dir_fd=parent, follow_symlinks=False)) == identity(expected),
                'Booklet changed during verification; retain the source')
    os.unlink(name, dir_fd=parent)
    os.fsync(parent)
    return (original.st_blocks - compressed.st_blocks) * 512


def compact_retired_booklets(live, releases, backups, device, available, required, planned):
    saved = 0
    if COMMIT != BOOKLET_BASELINE:
        return saved
    for release in BOOKLET_RELEASES:
        if available() >= required:
            break
        root = releases / release
        folder = root / 'content/grade-six-reviews'
        require(release in DUPLICATE_RELEASES and release not in (OLDER, PROTECTED)
                and validate_layout(live, releases, backups, release) == device,
                'Unreviewed historical booklet release')
        require(not os.path.lexists(root / 'node_modules') and os.listdir(root / '.next') == ['BUILD_ID'],
                'Expected a retired build without dependencies')
        parent = open_directory(folder)
        try:
            names = os.listdir(parent)
            require(os.fstat(parent).st_dev == device and 0 < len(names) <= 40
                    and all(BOOKLET_NAME.fullmatch(name) for name in names), 'Unexpected historical output directory')
            for name in sorted(names):
                if available() >= required:
                    break
                if name.endswith('.gz') or folder / name in planned:
                    continue
                require(identity(folder.lstat())[:2] == identity(os.fstat(parent))[:2], 'Booklet directory changed')
                saved += compact_booklet(parent, name, device)
        finally:
            os.close(parent)
    return saved


# Fixed, non-runnable releases identified by the read-only spring inventory.
# Only generated math exam files, excluding every object in the duplicate plan.
SPRING_BOOKLETS = (
    'previous-3e0334daa45d9f5280ccc6c7dad7447183dd35ea-52180372787-1',
    'previous-1e7b646158418364edc23dcae782ea71aebaea53-52153391550-1',
    'previous-2d4dc67166b89eb195f176488c0e4f8503dfda7b-46164858288-1',
    SECTION_RELEASE_BASELINE, DIRECTORY_BASELINE, FOCUS_RETRY_IDENTITIES[0], SECTION_ROLLBACK,
)
SPRING_PARTS = (
    'previous-c599444dc2b6a2dedf386c7ece737cde84ffeb39-52124456743-1',
    'previous-d6cf437c0509e1cf9032efa161d6d824df024bd3-52057415290-1',
    'previous-9f722b5f027ee919a803406adbbf667e2417209a-51886983754-1',
    'previous-ea6d7cca663b42f31494c8567e93bc96fc5f092a-51876640413-1',
    'previous-be827814c83395fa971e69a279eb4c28d14de010-51874221072-1',
)


def compact_spring_booklets(live, releases, backups, device, available, required, planned):
    print_release = (PROTECTED, OLDER) == PRINT_BASELINE
    if print_release:
        # The audited retired builds may have independent, generated student,
        # answer and pack exports. Preserve all bytes via the verified gzip path.
        selected = (OLDER, *PRINT_DUPLICATES[:3])
    elif (PROTECTED, OLDER) == SPRING_BASELINE:
        selected = (*SPRING_BOOKLETS, *SPRING_PARTS)
    elif (PROTECTED, OLDER) == COVERAGE_BASELINE:
        selected = REVIEW_BOOKLETS
    else:
        return 0
    saved = 0
    for release in selected:
        if available() >= required:
            break
        root = releases / release
        if not os.path.lexists(root):
            continue
        require(release != PROTECTED, 'Protected rollback cannot be compacted')
        if release in DIRECTORY_STAGES:
            verify_directory_stage(live, releases, backups, device, release, spring_booklets=True)
        else:
            require(validate_layout(live, releases, backups, release) == device, 'Unexpected booklet device')
        no_links(root / '.next')
        require(not os.path.lexists(root / 'node_modules') and os.listdir(root / '.next') == ['BUILD_ID'],
                'Expected stripped spring inventory entry')
        part = release in SPRING_PARTS
        groups = ('math-final-extension', 'math-final-sprint') if part else ('grade-six-reviews',)
        for group in groups:
            folder = root / 'content' / group
            no_links(folder)
            if not folder.is_dir():
                continue
            parent = open_directory(folder)
            try:
                require(os.fstat(parent).st_dev == device, 'Unexpected historical directory device')
                for name in sorted(os.listdir(parent)):
                    if available() >= required:
                        return saved
                    eligible = name in ('part-1.encrypted.json', 'part-2.encrypted.json') if part else BOOKLET_NAME.fullmatch(name)
                    if print_release and not name.startswith(('math-final-student', 'math-final-answers', 'math-final-pack')):
                        continue
                    if not eligible or name.endswith('.gz') or folder / name in planned:
                        continue
                    require(identity(folder.lstat())[:2] == identity(os.fstat(parent))[:2], 'Booklet directory changed')
                    saved += compact_booklet(parent, name, device, part=part)
            finally:
                os.close(parent)
    return saved


def prune_duplicates(live, releases, backups, device, available, target, apply=True):
    validate_layout(live, releases, backups)
    roots = [releases / OLDER, live, releases / PROTECTED]
    plans, skipped = duplicate_plan(live, releases, device)
    capacity = sum(row['allocated'] for row in plans)
    stage = releases / INTERRUPTED_SEED
    if capacity < target - available() and os.path.lexists(stage):
        verify_interrupted_seed(releases, backups, device)
        # Use the same three independent SHA-256 checks as for obsolete copies.
        # New or partially transferred materials have no match and stay intact.
        extra, extra_skipped = duplicate_plan(live, releases, device, INTERRUPTED_SEED)
        plans.extend(extra)
        capacity += sum(row['allocated'] for row in extra)
        skipped += extra_skipped
        roots.append(stage)
    failed = releases / FAILED_STAGE
    if capacity < target - available() and failed_stage_present(releases, backups):
        verify_failed_stage(live, releases, backups, device)
        extra, extra_skipped = duplicate_plan(live, releases, device, FAILED_STAGE)
        plans.extend(extra)
        capacity += sum(row['allocated'] for row in extra)
        skipped += extra_skipped
        roots.append(failed)
    for release in (*print_duplicates(), *DUPLICATE_RELEASES):
        if capacity >= target - available():
            break
        earlier = releases / release
        if not os.path.lexists(earlier):
            continue
        validate_layout(live, releases, backups, release)
        extra, extra_skipped = duplicate_plan(live, releases, device, release)
        plans.extend(extra)
        capacity += sum(row['allocated'] for row in extra)
        skipped += extra_skipped
        roots.append(earlier)
    old_failed = []
    if PROTECTED == DIRECTORY_BASELINE:
        for release in DIRECTORY_STAGES:
            if capacity >= target - available():
                break
            stage_root = releases / release
            if not os.path.lexists(stage_root) or stage_root in roots:
                continue
            verify_directory_stage(live, releases, backups, device, release)
            extra, extra_skipped = duplicate_plan(live, releases, device, release)
            extra = [row for row in extra if len({info[2:5] for info in row['signatures']}) == 1]
            plans.extend(extra)
            capacity += sum(row['allocated'] for row in extra)
            skipped += extra_skipped
            old_failed.append(release)
            roots.append(releases / release)
    root_ids = {path: identity(path.stat())[:5] for path in roots}
    require(len({row[:2] for row in root_ids.values()}) == len(roots), 'Release directories must be distinct')
    directories = []
    if capacity < target - available():
        for older in roots:
            if older.parent == releases and older.name not in (PROTECTED, INTERRUPTED_SEED, FAILED_STAGE, *old_failed):
                directories.extend(empty_source_directories(older, device))
    directory_bytes = sum(allocated for _, _, allocated in directories)
    metrics = {'duplicateCandidates': len(plans), 'duplicateCandidateMiB': capacity // 1024**2,
               'duplicateSkipped': skipped, 'emptySourceDirectories': len(directories),
               'emptySourceMiB': directory_bytes // 1024**2}
    if (apply and capacity + directory_bytes < target - available()
            and live == LIVE and releases == RELEASES and backups == BACKUPS):
        validate_layout(live, releases, backups)
        saved = compact_old_indexes(device, available, target - capacity - directory_bytes)
        metrics['historicalIndexSavingsMiB'] = saved // 1024**2
        if capacity + directory_bytes < target - available():
            # Do not depend on how many empty directory blocks the filesystem
            # actually releases. Preserve a small allowance for concurrent use.
            saved = compact_retired_booklets(live, releases, backups, device, available,
                                              target - capacity + 4 * 1024**2, {row['paths'][0] for row in plans})
            saved += compact_spring_booklets(live, releases, backups, device, available,
                                             target - capacity + 4 * 1024**2, {row['paths'][0] for row in plans})
            metrics['retiredBookletSavingsMiB'] = saved // 1024**2
        validate_layout(live, releases, backups)
    # Last resort after lossless compression. Never walk a media directory.
    fixed = [(RETIRED_CLIP, RETIRED_CLIP_DIGEST)]
    if failed in roots and (FAILED_STAGE, PROTECTED) == FOCUS_RETRY_IDENTITIES:
        fixed.extend(FOCUS_RETRY_CLIPS)
    directory_credit = directory_bytes
    if PROTECTED == SECTION_RELEASE_BASELINE and capacity + directory_bytes < target - available():
        fixed.extend(SECTION_RELEASE_CLIPS)
        if failed in roots and FAILED_STAGE == SECTION_ROLLBACK:
            fixed.extend(SECTION_ROLLBACK_CLIPS)
        # Actual free space decides when to stop. Do not rely on estimated
        # empty-directory blocks to cover the last part of this shortfall.
        directory_credit = 0
    if (old_failed or (PROTECTED, OLDER) == SPRING_BASELINE) and capacity < target - available():
        fixed.extend(DIRECTORY_CLIPS)
        directory_credit = 0
    if (PROTECTED, OLDER) in (TERM_BASELINE, EDITION_BASELINE) and capacity + directory_bytes < target - available():
        fixed.extend(TERM_IMAGES if (PROTECTED, OLDER) == TERM_BASELINE else EDITION_IMAGES)
        directory_credit = 0
    if (PROTECTED, OLDER) == ENGLISH_BASELINE and capacity + directory_bytes < target - available():
        fixed.extend(ENGLISH_IMAGES)
        directory_credit = 0
    review_extra = ()
    if (PROTECTED, OLDER) == COVERAGE_BASELINE and capacity + directory_bytes < target - available():
        # Only add stripped, receipted builds to the final, pinned file lookup.
        # Do not add them to the generated-file, duplicate or directory walks.
        for name in COVERAGE_RETIRED:
            retired = releases / name
            if retired in roots or not os.path.lexists(retired):
                continue
            require(coverage_retired(name) and validate_layout(live, releases, backups, name) == device,
                    'Invalid retired release identity')
            if not stripped_audio_release(retired):
                continue
            roots.append(retired)
            root_ids[retired] = identity(retired.stat())[:5]
        require(len({row[:2] for row in root_ids.values()}) == len(roots), 'Release directories must be distinct')
        review_extra = REVIEW_EXTRA
        fixed.extend(pair for pair in (*COVERAGE_MEDIA, *review_extra) if pair not in fixed)
        directory_credit = 0
    elif (PROTECTED, OLDER) == PRINT_BASELINE and capacity + directory_bytes < target - available():
        # Only the eight reviewed releases after stripping. Recheck the
        # pinned print font against both independent retained copies.
        review_extra = (PRINT_FONT, *REVIEW_EXTRA)
        fixed.extend(pair for pair in (*COVERAGE_MEDIA, *review_extra) if pair not in fixed)
        directory_credit = 0
    for relative, digest in fixed:
        if capacity + directory_credit >= target - available():
            break
        for older in roots:
            if older.parent != releases:
                continue
            # The general plan already includes continuous.m4a in older
            # retired releases. Never count a file twice toward the budget.
            try:
                if stripped_print_release(older):
                    if (relative, digest) not in (*COVERAGE_MEDIA, *review_extra, (RETIRED_CLIP, RETIRED_CLIP_DIGEST)):
                        continue
                elif not stripped_audio_release(older):
                    continue
                elif coverage_retired(older.name):
                    if (relative, digest) not in (*COVERAGE_MEDIA, *review_extra):
                        continue
                elif ((PROTECTED, OLDER) == PRINT_BASELINE and (relative, digest) in COVERAGE_MEDIA
                      or relative == CONTINUOUS_TRACK or (relative, digest) in review_extra):
                    continue
                paths = tuple(root / relative for root in (older, live, releases / PROTECTED))
                clip = inspect_duplicate(paths, device)
                if (clip['allocated'] and clip['sha256'] == digest
                        and len({info[2:5] for info in clip['signatures']}) == 1):
                    plans.append({**clip, 'mediaRelease': older.name})
                    capacity += clip['allocated']
            except (SpaceError, OSError):
                metrics['duplicateSkipped'] += 1
        metrics.update(duplicateCandidates=len(plans), duplicateCandidateMiB=capacity // 1024**2)
    if not apply:
        return metrics
    archive_next = False
    if (capacity + directory_bytes < max(0, target - available()) and failed in roots and
            FAILED_STAGE == 'dfb70ece5f6fc63cd3d83a1847433581dee3b686-51882191851-1' and
            (backups.parent / 'failed-release-archives').is_dir()):
        # Only the failed stage may be prepared ahead of its verified move.
        # The workflow must retry after that move and measure actual free
        # space again before touching any other copies or starting an upload.
        local = [row for row in plans if failed in row['paths'][0].parents]
        if local:
            residual = math_archive_savings(failed, backups, device, {row['paths'][0] for row in local})
            metrics['residualMiB'] = residual // 1024**2
            if capacity + directory_bytes + residual >= target - available():
                archive_next = True
                plans = local
                directories = []
                roots = [failed, live, releases / PROTECTED]
    if not archive_next and capacity + directory_bytes < max(0, target - available()):
        # Diagnostic only on an insufficient plan. Do not enumerate the independent
        # media directory or add any file to the removal plan. Report only hashes
        # of fixed catalogue images with identical independent retained originals.
        if live == LIVE and releases == RELEASES and (PROTECTED, OLDER) == ENGLISH_BASELINE:
            remaining = {}
            reviewed = {path for path, _ in (*TERM_IMAGES, *EDITION_IMAGES)}
            for module, count in ((1, 32), (2, 15)):
                for number in range(1, count + 1):
                    path = RETIRED_CLIP.with_name(f'm{module}-q{number:02}.png')
                    if path in reviewed:
                        continue
                    for root in roots:
                        if root.parent != releases:
                            continue
                        try:
                            if not stripped_audio_release(root):
                                continue
                            copy = inspect_duplicate((root / path, live / path, releases / PROTECTED / path), device)
                            if copy['allocated']:
                                remaining[path.name] = copy['sha256']
                                break
                        except (SpaceError, OSError):
                            continue
            metrics['remainingCatalogueDigests'] = remaining
        raise InsufficientCapacity('Verified duplicate capacity is insufficient; no duplicate files were removed', **metrics)
    if stage in roots:
        verify_interrupted_seed(releases, backups, device)
    if failed in roots and FAILED_STAGE not in old_failed:
        verify_failed_stage(live, releases, backups, device)
    for release in old_failed:
        verify_directory_stage(live, releases, backups, device, release)
    removed = 0
    for plan in plans:
        if available() >= target:
            break
        for path in roots:
            no_links(path)
            require(identity(path.stat())[:5] == root_ids[path], 'Retained release root changed; remaining copies retained')
        if 'mediaRelease' in plan:
            release = plan['mediaRelease']
            require(validate_layout(live, releases, backups, release) == device
                    and (stripped_print_release(releases / release) or stripped_audio_release(releases / release)),
                    'Retired media release changed; remaining copies retained')
        inspect_duplicate(plan['paths'], device, expected=plan, remove=True)
        removed += 1
    if archive_next:
        raise InsufficientCapacity('Preflight residual needs verified archival before a fresh capacity check',
                                   duplicateFilesRemoved=removed, **metrics)
    removed_dirs = 0
    for directory, signature, _ in directories:
        if available() >= target:
            break
        parent = open_directory(directory.parent)
        try:
            info = os.stat(directory.name, dir_fd=parent, follow_symlinks=False)
            require(identity(info)[:5] == signature, 'Empty source directory changed during verification')
            # rmdir itself rejects new files, directory links and mounted trees.
            os.rmdir(directory.name, dir_fd=parent)
        finally:
            os.close(parent)
        removed_dirs += 1
    require(available() >= target, 'Concurrent disk use exhausted verified duplicate savings',
            duplicateFilesRemoved=removed, emptyDirectoriesRemoved=removed_dirs, **metrics)
    return {'duplicateFilesRemoved': removed, 'emptyDirectoriesRemoved': removed_dirs, **metrics}


def summary(plan):
    totals = {}
    for label, _path, rows in plan:
        item = totals.setdefault(label, {'entries': 0, 'fileMiB': 0, 'bytes': 0})
        item['entries'] += len(rows)
        item['bytes'] += sum(row[6] for row in rows.values() if stat.S_ISREG(row[2]))
    for item in totals.values():
        item['fileMiB'] = item.pop('bytes') // 1024**2
    return totals


def recover_space(live, releases, backups, available, apply=False, target=TARGET_FREE):
    initial = available()
    if initial >= target:
        return {'changed': False, 'rootFreeMiB': initial // 1024**2, 'spacePreparationNeeded': False}
    require(getattr(shutil.rmtree, 'avoids_symlink_attacks', False), 'A descriptor-safe rmtree implementation is required')
    device = validate_layout(live, releases, backups)
    include_failed = failed_stage_present(releases, backups)
    if include_failed:
        verify_failed_stage(live, releases, backups, device)
    plan = deletion_plan(live, releases, device, include_failed)
    metrics = {'rootFreeMiB': initial // 1024**2, 'requiredRootMiB': (target + 1024**2 - 1) // 1024**2,
               'generatedCandidates': summary(plan)}
    if not apply:
        estimated = sum(row[6] for _label, _path, rows in plan for row in rows.values() if stat.S_ISREG(row[2]))
        if initial + estimated < target:
            metrics.update(prune_duplicates(live, releases, backups, device, available, target, apply=False))
        return {'changed': False, 'dryRun': True, **metrics}
    # Validate every target again before the first deletion. Failure leaves all
    # generated trees, current app and latest rollback untouched.
    validate_layout(live, releases, backups)
    if include_failed:
        verify_failed_stage(live, releases, backups, device)
    require(all(scan_generated(path, device) == rows for _label, path, rows in plan),
            'Generated content changed during preflight; nothing was removed')
    removed = 0
    for _label, path, rows in plan:
        if available() >= target:
            break
        validate_layout(live, releases, backups)
        if (releases / FAILED_STAGE) in path.parents:
            verify_failed_stage(live, releases, backups, device)
        require(scan_generated(path, device) == rows, 'Generated content changed; remaining targets retained')
        if _label == 'older-choice-print':
            remove_print_file(releases / OLDER, path, rows['.'])
        elif stat.S_ISDIR(path.lstat().st_mode):
            shutil.rmtree(path)
        else:
            path.unlink()
        removed += 1
    duplicates = {}
    if available() < target:
        try:
            duplicates = prune_duplicates(live, releases, backups, device, available, target)
        except SpaceError as error:
            error.metrics = {**metrics, 'removedTargets': removed, **error.metrics, 'rootFreeMiB': available() // 1024**2}
            raise
    final = available()
    require(final >= target, 'Reviewed generated content was insufficient; deployment remains blocked',
            removedTargets=removed, **{**metrics, 'rootFreeMiB': final // 1024**2})
    return {'changed': bool(removed or duplicates.get('historicalIndexSavingsMiB') or duplicates.get('retiredBookletSavingsMiB') or duplicates.get('duplicateFilesRemoved') or duplicates.get('emptyDirectoriesRemoved')),
            'removedTargets': removed, 'rootFreeMiB': final // 1024**2,
            'requiredRootMiB': metrics['requiredRootMiB'], 'generatedCandidates': metrics['generatedCandidates'], **duplicates}


def target_for_upload(upload_bytes, largest_file_bytes=None, playback_sha=None):
    if upload_bytes is None:
        require(largest_file_bytes is None, 'A largest file size requires a checkout size')
        return TARGET_FREE
    require(upload_bytes > 0, 'A positive checkout size is required')
    if largest_file_bytes is None:
        return BUILD_HEADROOM + upload_bytes + UNMEASURED_UPLOAD_MARGIN
    require(0 < largest_file_bytes <= upload_bytes, 'Invalid largest checkout file size')
    # rsync writes one temporary replacement at a time beside the seeded files.
    measured = BUILD_HEADROOM + upload_bytes + largest_file_bytes + TRANSFER_HEADROOM
    if playback_sha in (PLAYBACK_PLAN, *MEDIA_PLANS):
        # Only the historic estimate includes the staged tracks. Never subtract
        # from measured bytes. Keep the 16 MiB gap before the second check.
        verified = MEDIA_BYTES + AUTHORING_BYTES if playback_sha in MEDIA_PLANS else PLAYBACK_BYTES
        return max(measured + 16 * 1024**2, ARCHIVE_PREFLIGHT_FLOOR - verified)
    return max(measured, ARCHIVE_PREFLIGHT_FLOOR)


def main():
    parser = argparse.ArgumentParser(); parser.add_argument('--apply', action='store_true')
    parser.add_argument('--upload-bytes', type=int, help='Allocated bytes in the clean runner checkout')
    parser.add_argument('--largest-file-bytes', type=int, help='Size of the largest regular file in that checkout')
    parser.add_argument('--playback-sha')
    args = parser.parse_args()
    target = target_for_upload(args.upload_bytes, args.largest_file_bytes, args.playback_sha)
    require(os.geteuid() == 0, 'Root is required for fixed release-space preparation')
    no_links(LOCK)
    descriptor = os.open(LOCK, os.O_RDWR | os.O_NOFOLLOW)
    with os.fdopen(descriptor, 'r+') as lock:
        info = os.fstat(lock.fileno())
        require(stat.S_ISREG(info.st_mode) and info.st_uid == 0 and stat.S_IMODE(info.st_mode) == 0o600,
                'Invalid private release lock')
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        result = recover_space(LIVE, RELEASES, BACKUPS, lambda: shutil.disk_usage(RELEASES).free,
                               apply=args.apply, target=target)
        print(json.dumps({'fastReleaseSpace': result}), flush=True)


if __name__ == '__main__':
    try:
        main()
    except (SpaceError, OSError, ValueError) as error:
        print(json.dumps({'fastReleaseSpaceBlocked': True, 'reason': str(error) if isinstance(error, SpaceError) else type(error).__name__,
                          **getattr(error, 'metrics', {})}), flush=True)
        raise SystemExit(75 if isinstance(error, InsufficientCapacity) else 1) from None
