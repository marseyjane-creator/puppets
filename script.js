let video;
let poseNet;
let poses = [];

let stage;
let stageY = 0;
let scaledHeight, aspect;

// CLOUD SETTINGS
let cloud;
let cloudCenter;
let cloudOffset = 550; 
let cloudFlipCount = 0; 
let cloudSpeed = 4;    
let cloudDirection = 1; 
let gameLost = false; 

// ASSETS
let jackBody, jackLeftArm, jackRightArm, jackFull, goldenEgg;
let eggs = [];
let eggSize = 30;

// MOVEMENT
let jackX, jackY;
let climbAmount = 0;
let walkCycle = 0;

function preload() {
  stage = loadImage("assets/background.png");
  jackBody = loadImage("assets/jackbody.png"); 
  jackLeftArm = loadImage("assets/jackleftarm.png");
  jackRightArm = loadImage("assets/jackrightarm.png");
  jackFull = loadImage("assets/jackfull.png");
  goldenEgg = loadImage("assets/goldenegg.png");
  cloud = loadImage("assets/cloud.png");
}

function setup() {
  createCanvas(windowWidth, windowHeight); 
  cloudCenter = width / 2; 
  
  aspect = stage.height / stage.width;
  scaledHeight = width * aspect;
  stageY = height - scaledHeight;

  video = createCapture(VIDEO);
  video.size(640, 480);
  video.hide();

  poseNet = ml5.poseNet(video, () => console.log("PoseNet Active"));
  poseNet.on("pose", (results) => { poses = results; });

  jackX = width / 2;
  jackY = height - 200;

  // Initialize eggs
  let spacing = 250;
  let maxScroll = 2500; 
  for (let yPos = height * 0.7; yPos > -maxScroll; yPos -= spacing) {
    eggs.push({ x: random(width * 0.2, width * 0.8), y: yPos, speed: random(2, 5), active: true });
  }
}

function draw() {
  background(20);
  imageMode(CORNER);
  image(stage, 0, stageY + climbAmount, width, scaledHeight);

  if (poses.length > 0) {
    let pose = poses[0].pose;
    
    if (pose.score > 0.15) {
      // Map Jack to Nose Position
      let targetX = map(pose.nose.x, 640, 0, 0, width);
      let targetY = map(pose.nose.y, 0, 480, height/2, height - 100);
      jackX = lerp(jackX, targetX, 0.1);
      jackY = lerp(jackY, targetY, 0.1);

      // Climb Logic
      if (pose.leftWrist.y < pose.nose.y || pose.rightWrist.y < pose.nose.y) {
        if (climbAmount < 3400 && !gameLost) {
          climbAmount += 5;
          walkCycle += 0.2; 
        }
      }

      updateEggs();
      checkEggCollisions(pose);
      drawEggs();
      
      // State Management
      if (climbAmount < 3400) {
        drawJack(pose); 
      } else {
        // TOP OF THE BEANSTALK
        if (gameLost) {
          drawLostScreen();
        } else {
          drawRegularJack();
          
          if (cloudFlipCount < 3) {
            handleClouds();
          } else {
            drawEndScreen();
          }
        }
      }
    }
  }
}

function handleClouds() {
  imageMode(CENTER);
  let currentCloudY = 450; 
  let cloudScale = 0.6;

  // Move and Bounce
  cloudCenter += cloudSpeed * cloudDirection;
  if (cloudCenter > width - 300 || cloudCenter < 300) {
    cloudDirection *= -1; 
    cloudFlipCount++; 
  }

  let leftCloudX = cloudCenter - cloudOffset;
  let rightCloudX = cloudCenter + cloudOffset;

  push();
  image(cloud, leftCloudX, currentCloudY, cloud.width * cloudScale, cloud.height * cloudScale);
  image(cloud, rightCloudX, currentCloudY, cloud.width * cloudScale, cloud.height * cloudScale);
  pop();

  // Collision Math
  let fullScale = 0.5;
  let jackW = (jackFull.width * fullScale) * 0.6; 
  let jackH = (jackFull.height * fullScale) * 0.8;
  let cloudW = (cloud.width * cloudScale) * 0.7;
  let cloudH = (cloud.height * cloudScale) * 0.5;

  if (rectsOverlap(jackX, jackY, jackW, jackH, leftCloudX, currentCloudY, cloudW, cloudH) ||
      rectsOverlap(jackX, jackY, jackW, jackH, rightCloudX, currentCloudY, cloudW, cloudH)) {
    gameLost = true;
  }
}

function rectsOverlap(x1, y1, w1, h1, x2, y2, w2, h2) {
  return x1 - w1/2 < x2 + w2/2 && x1 + w1/2 > x2 - w2/2 && y1 - h1/2 < y2 + h2/2 && y1 + h1/2 > y2 - h2/2;
}

function drawEndScreen() {
  rectMode(CENTER);
  textAlign(CENTER, CENTER);
  
  // Background Box
  fill(128, 128, 0, 200); 
  rect(width / 2, height / 2 - 50, 900, 150);
  
  // Title Text
  textSize(42);
  fill(255, 215, 0); 
  text("YOU REACHED THE GIANT'S CASTLE!", width / 2, height / 2 - 80);
  
  // Egg Counter
  let collected = eggs.filter(e => !e.active).length;
  textSize(32);
  fill(255);
  text("Total Golden Eggs Collected: " + collected, width / 2, height / 2 - 20);
}

function drawLostScreen() {
  rectMode(CENTER);
  textAlign(CENTER, CENTER);
  
  // Background Box
  fill(200, 0, 0, 220);
  rect(width / 2, height / 2 - 50, 900, 150);
  
  // Title Text
  textSize(42);
  fill(255); 
  text("YOU LOST! THE CLOUDS GOT YOU!", width / 2, height / 2 - 80);
  
  // Egg Counter (Even if you lose, we show your progress!)
  let collected = eggs.filter(e => !e.active).length;
  textSize(32);
  fill(255, 200, 200);
  text("You managed to grab " + collected + " eggs before falling!", width / 2, height / 2 - 20);
}
function drawJack(pose) {
  imageMode(CENTER);
  let jackScale = 0.4;
  let armScale = 0.32; 
  let nX = jackX;
  let nY = jackY;

  let isClimbing = (pose.leftWrist.y < pose.nose.y || pose.rightWrist.y < pose.nose.y);
  let leftArmAngle = 1.5; 
  let rightArmAngle = 1.5;

  if (isClimbing) {
    leftArmAngle = sin(walkCycle) * 1.2;
    rightArmAngle = sin(walkCycle + PI) * 1.2; 
  }

  let climbBounce = sin(walkCycle * 2) * 10;
  
  push();
  translate(nX - 50, nY - 45 + climbBounce); 
  rotate(leftArmAngle);
  image(jackLeftArm, (jackLeftArm.width * armScale) / 2, 0, jackLeftArm.width * armScale, jackLeftArm.height * armScale);
  pop();

  image(jackBody, nX, nY + climbBounce, jackBody.width * jackScale, jackBody.height * jackScale);

  push();
  translate(nX - 50, nY - 77 + climbBounce); 
  rotate(rightArmAngle);
  image(jackRightArm, (jackRightArm.width * armScale) / 2, 0, jackRightArm.width * armScale, jackRightArm.height * armScale);
  pop();
}

function drawRegularJack() {
  imageMode(CENTER);
  image(jackFull, jackX, jackY, jackFull.width * 0.5, jackFull.height * 0.5);
}

function updateEggs() {
  for (let egg of eggs) {
    if (egg.active) {
      egg.x += egg.speed;
      if (egg.x > width) egg.x = -eggSize;
    }
  }
}

function checkEggCollisions(pose) {
  let jackWidth = 80; 
  let jackHeight = 150; 
  for (let egg of eggs) {
    if (egg.active) {
      let eggScreenY = egg.y + climbAmount;
      if (egg.x > jackX - jackWidth/2 && egg.x < jackX + jackWidth/2 &&
          eggScreenY > jackY - 50 && eggScreenY < jackY + jackHeight/2) {
        egg.active = false;
      }
    }
  }
}

function drawEggs() {
  imageMode(CENTER);
  for (let egg of eggs) {
    if (egg.active) {
      image(goldenEgg, egg.x, egg.y + climbAmount, eggSize, eggSize);
    }
  }
}