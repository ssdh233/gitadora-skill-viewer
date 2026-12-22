const { CURRENT_VERSION, CURRENT_VERSION_2 } = require("../constants");
const pg = require("../modules/pg");
const pageCache = require("../modules/pageCache");

function isValidSkillData(skillData) {
  return (
    skillData.hot &&
    skillData.hot.data &&
    skillData.hot.data.length >= 25 &&
    skillData.other &&
    skillData.other.data &&
    skillData.other.data.length >= 25
  );
}

function gatherKasegiResult({ skillData, kasegiResult }) {
  const newKasegiResult = Object.assign({}, kasegiResult);
  const skillPoint = (parseFloat(skillData.hot.point) + parseFloat(skillData.other.point)).toFixed(2);
  const skillLevel = Math.floor(skillPoint / 250) * 250;

  if (!newKasegiResult[skillLevel]) {
    newKasegiResult[skillLevel] = {
      hot: {},
      other: {},
      count: 1
    };
  } else {
    newKasegiResult[skillLevel].count += 1;
  }

  const addToKasegiResult = hotType => item => {
    const key = `${item.name} ${item.diff}-${item.part}`;

    if (!newKasegiResult[skillLevel][hotType][key]) {
      newKasegiResult[skillLevel][hotType][key] = {
        name: item.name,
        diff: item.diff,
        part: item.part,
        diffValue: item.diff_value,
        skills: [item.skill_value],
        playerSkills: [skillPoint]
      };
    } else {
      const { skills, playerSkills, ...rest } = newKasegiResult[skillLevel][hotType][key];
      newKasegiResult[skillLevel][hotType][key] = {
        ...rest,
        skills: skills.concat(item.skill_value),
        playerSkills: playerSkills.concat(skillPoint)
      };
    }
  };

  skillData.hot.data.forEach(addToKasegiResult("hot"));
  skillData.other.data.forEach(addToKasegiResult("other"));

  return newKasegiResult;
}

function extractKasegiResult(gatheredKasegiResult) {
  const kasegiResult = {};
  Object.keys(gatheredKasegiResult).forEach(skillLevel => {
    kasegiResult[skillLevel] = {
      hot: [],
      other: [],
      count: gatheredKasegiResult[skillLevel].count
    };

    const extractKasegiResultByType = hotType => {
      let gatheredResult = gatheredKasegiResult[skillLevel][hotType];
      Object.keys(gatheredResult).forEach(key => {
        const { skills, playerSkills, ...rest } = gatheredResult[key];

        kasegiResult[skillLevel][hotType].push({
          ...rest,
          averageSkill: (skills.map(parseFloat).reduce((cur, acc) => cur + acc) / skills.length).toFixed(2),
          count: skills.length,
          averagePlayerSKill: (
            playerSkills.map(parseFloat).reduce((cur, acc) => cur + acc) / playerSkills.length
          ).toFixed(2)
        });
      });
    };

    extractKasegiResultByType("hot");
    extractKasegiResultByType("other");
  });

  return kasegiResult;
}

async function kasegi({ version, type }) {
  const sql = `select * from skill where version=$$${version}$$ order by "playerId" asc;`;

  const result = await pg.query(sql);
  let gatheredKasegiResult = {};
  result.rows.forEach(userData => {
    try {
      const skillData = userData[`${type}Skill`];

      if (isValidSkillData(skillData)) {
        gatheredKasegiResult = gatherKasegiResult({
          skillData,
          kasegiResult: gatheredKasegiResult
        });
      }
    } catch (e) {
      console.error(e);
    }
  });

  const kasegiResult = extractKasegiResult(gatheredKasegiResult);
  for (const skillLevel of Object.keys(kasegiResult)) {
    const result = kasegiResult[skillLevel];

    const listHotString = JSON.stringify(result.hot);
    const listOtherString = JSON.stringify(result.other);
    const count = result.count;
    const sql = `
            do $sql$
              begin
                update kasegi_new set list_hot=$$${listHotString}$$, list_other=$$${listOtherString}$$, count=$$${count}$$, updated_at=now() where version=$$${version}$$ and type=$$${type}$$ and scope=${skillLevel};
                IF NOT FOUND THEN
                  insert into kasegi_new (version, type, scope, list_hot, list_other, count, updated_at) values ($$${version}$$,$$${type}$$,${skillLevel},$$${listHotString}$$,$$${listOtherString}$$,${count},now());
                END IF;
              end
            $sql$
          `;

    await pg.query(sql);
    console.log(`Update kasegi_new data successfully for ${version} ${type} ${skillLevel} `);
  }
}

module.exports = {
  // Run one version/type at a time: each run loads the whole version's skill table into memory.
  job: async () => {
    for (const version of [CURRENT_VERSION, CURRENT_VERSION_2]) {
      for (const type of ["guitar", "drum"]) {
        try {
          await kasegi({ version, type });
        } catch (e) {
          console.error(`kasegi_new job failed for ${version} ${type}`, e);
        }
      }
    }
    // cached kasegi pages keep showing the old data until they are rendered again
    pageCache.clear();
  },
  // every day 20:00 UTC = 5:00 JST
  cronSchedule: "0 0 20 * * *"
  // cronSchedule: "0 0 * * * *" // for testing
};
