package com.ipa.englishlearningapi.controller;


import com.ipa.englishlearningapi.dto.GenerateRequest;
import com.ipa.englishlearningapi.service.AiService;

import org.springframework.web.bind.annotation.*;

import java.util.Map;


@RestController
@RequestMapping("/api/ai")
@CrossOrigin
public class AIController {


    private final AiService aiService;


    public AIController(AiService aiService){

        this.aiService = aiService;

    }



    @PostMapping("/generate")
    public String generate(
            @RequestBody GenerateRequest request
    ){

        return aiService.generateWords(
                request.getTopic(),
                request.getQuantity()
        );

    }


}
